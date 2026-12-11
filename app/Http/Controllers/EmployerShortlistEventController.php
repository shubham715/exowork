<?php
namespace App\Http\Controllers;

use App\Services\{EmployerCandidatePool, WhatsAppCloud, WhatsAppOutbox, WhatsAppTemplateCatalog};
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB};
use Illuminate\Support\Str;

class EmployerShortlistEventController extends Controller
{
    private function job(Request $request, int $id): object {
        $employer = app(EmployerWorkspaceController::class)->employer($request);
        abort_unless($employer->status === 'verified', 403, 'Company verification is required.');
        $job = DB::table('job_posts')->where('employer_id', $employer->id)->whereNull('deleted_at')->find($id);
        abort_unless($job, 404);
        return $job;
    }
    private function template(WhatsAppCloud $cloud): array {
        app(\App\Services\InterviewTemplateApprovalSync::class)->refresh($cloud);
        foreach (['interview_invitation','interview_scheduled'] as $key) {
            $spec = WhatsAppTemplateCatalog::get($key);
            $local = DB::table('whatsapp_templates')->where('system_key',$key)->first();
            if (!$cloud->missing() && $local && $local->review_status === 'approved' && $local->meta_status === 'APPROVED'
                && $local->account_id === $cloud->accountId() && $local->body === $spec['body'] && $local->name === $spec['name']) {
                return ['ready'=>true,'key'=>$key,'name'=>$spec['name'],'body'=>$spec['body'],'buttons'=>$spec['buttons']??[],'status'=>'APPROVED',
                    'message'=>$key==='interview_invitation'?'Approved invitation with WhatsApp attendance buttons.':'Approved interview template. Candidates can respond in their panel or reply Yes/No directly to this message.'];
            }
        }
        $spec=WhatsAppTemplateCatalog::get('interview_invitation');
        return ['ready'=>false,'key'=>'interview_invitation','name'=>$spec['name'],'body'=>$spec['body'],'buttons'=>$spec['buttons']??[],'status'=>'NOT_READY',
            'message'=>$cloud->missing()?'WhatsApp is not configured for this app. You can still schedule interviews; candidates can accept or decline in My interviews.':'WhatsApp approval is checked automatically for enabled interview templates. Once the exact template is approved, invitations become available. You can schedule without WhatsApp while waiting.'];
    }
    public function context(Request $request, int $id, WhatsAppCloud $cloud) {
        $job=$this->job($request, $id);
        return response()->json(['template'=>$this->template($cloud), 'today'=>now('Asia/Kolkata')->toDateString(), 'company'=>DB::table('employers')->where('id',$job->employer_id)->value('name')])->header('Cache-Control', 'no-store');
    }
    public function store(Request $request, int $id, WhatsAppCloud $cloud, WhatsAppOutbox $outbox) {
        $job = $this->job($request, $id);
        $data = $request->validate(['request_id'=>'required|uuid', 'event_date'=>'required|date_format:Y-m-d|after:'.now('Asia/Kolkata')->toDateString(),
            'event_time'=>'required|date_format:H:i', 'mode'=>'required|in:On-site,Online,Phone', 'location'=>'required|string|max:255', 'send_whatsapp'=>'required|boolean', 'candidate_ids'=>'required|array|min:1|max:500', 'candidate_ids.*'=>'required|integer|distinct']);
        $existing = DB::table('employer_shortlist_events')->where('request_id', $data['request_id'])->first();
        if ($existing) {
            abort_unless($existing->job_post_id === $job->id && $existing->employer_id === $job->employer_id, 404);
            return response()->json(['event_id'=>$existing->id, 'message'=>'This event was already created.']);
        }
        $template=$this->template($cloud);
        abort_if($data['send_whatsapp'] && !$template['ready'],422,$template['message']);
        $scheduled=Carbon::createFromFormat('Y-m-d H:i',$data['event_date'].' '.$data['event_time'],'Asia/Kolkata')->utc();
        // Serialize reservation of send times across all employer events on this account.
        $result = Cache::lock('whatsapp:shortlist-event:create', 60)->block(5, function () use ($request, $data, $job, $cloud, $outbox, $template, $scheduled) {
            return DB::transaction(function () use ($request, $data, $job, $cloud, $outbox, $template, $scheduled) {
                DB::table('job_posts')->where('id', $job->id)->lockForUpdate()->first();
                $existing = DB::table('employer_shortlist_events')->where('request_id', $data['request_id'])->first();
                if ($existing) {
                    abort_unless($existing->job_post_id === $job->id && $existing->employer_id === $job->employer_id, 404);
                    return ['event_id'=>$existing->id, 'message'=>'This event was already created.'];
                }
                $pool = app(EmployerCandidatePool::class)->records($job->employer_id)->where('job_post_id', $job->id)->where('status', 'shortlisted')->pluck('candidate_id');
                abort_unless(collect($data['candidate_ids'])->diff($pool)->isEmpty(), 422, 'Some candidates are no longer shortlisted. Refresh the candidate pool.');
                $candidates = DB::table('candidates')->whereIn('id', $data['candidate_ids'])->where('profile_status','active')->whereNull('deleted_at')->lockForUpdate()->get();
                abort_unless($candidates->count()===count($data['candidate_ids']),422,'A selected candidate profile is unavailable. Refresh the pool.');
                $event = DB::table('employer_shortlist_events')->insertGetId(['employer_id'=>$job->employer_id, 'job_post_id'=>$job->id, 'actor_user_id'=>$request->user()->id,
                    'request_id'=>$data['request_id'], 'event_date'=>$data['event_date'], 'scheduled_at'=>$scheduled, 'mode'=>$data['mode'], 'location'=>$data['location'], 'created_at'=>now(), 'updated_at'=>now()]);
                $last = DB::table('whatsapp_messages')->where('status', 'queued')->max('available_at');
                $available = $last ? Carbon::parse($last)->max(now())->addSeconds(10) : now();
                $queued = 0; $skipped = 0;
                foreach ($candidates as $candidate) {
                    $reason = null; $message = null; $recipient = null;
                    $application=DB::table('applications')->where('candidate_id',$candidate->id)->where('job_post_id',$job->id)->lockForUpdate()->first();
                    if(!$application) {
                        $applicationId=DB::table('applications')->insertGetId(['candidate_id'=>$candidate->id,'job_post_id'=>$job->id,'status'=>'employer_invited','submitted_by_user_id'=>$request->user()->id,'submitted_at'=>null,'created_at'=>now(),'updated_at'=>now()]);
                    } else {
                        $applicationId=$application->id;
                        abort_if(DB::table('interviews')->where('application_id',$applicationId)->whereIn('status',['scheduled','confirmed'])->exists(),422,'A selected candidate already has an open interview. Manage it from Interviews.');
                    }
                    $interview=DB::table('interviews')->insertGetId(['application_id'=>$applicationId,'scheduled_at'=>$scheduled,'mode'=>$data['mode'],'location'=>$data['location'],'status'=>'scheduled','agent_id'=>$request->user()->id,'created_at'=>now(),'updated_at'=>now()]);
                    if (!$data['send_whatsapp']) $reason='WhatsApp not requested; interview available in candidate panel';
                    elseif (!$candidate->whatsapp_consent || $candidate->profile_status !== 'active' || $candidate->deleted_at) $reason='WhatsApp consent missing or profile inactive';
                    if(!$reason) {
                        try {$recipient=$cloud->recipient($candidate->whatsapp ?? '');} catch (\Illuminate\Validation\ValidationException $e) {$reason='Invalid WhatsApp number';}
                        if($recipient && DB::table('whatsapp_opt_outs')->where('recipient',$recipient)->exists()) $reason='Recipient opted out';
                    }
                    if (!$reason) {
                        $company=DB::table('employers')->where('id',$job->employer_id)->first();
                        $name=trim($candidate->first_name.' '.$candidate->last_name);
                        $when=$scheduled->copy()->timezone('Asia/Kolkata')->format('d F Y, h:i A').' IST';
                        $url=rtrim(config('app.url'),'/').'/candidate/interviews';
                        $parameters=$template['key']==='interview_invitation'?[$name,$job->title,$company->name,$when,$data['location'],$url]
                            :[$name,$job->title,$company->name,$when,$data['location'],$company->contact_name ?: 'EXOWORK coordinator',($job->salary_min ? 'INR '.number_format($job->salary_min).($job->salary_max && $job->salary_max!=$job->salary_min?' - '.number_format($job->salary_max):''):'Not specified'),$url];
                        $message=$outbox->system($template['key'],$recipient,$parameters,['candidate_id'=>$candidate->id,'actor_user_id'=>$request->user()->id,'employer_id'=>$job->employer_id,
                            'request_id'=>(string)Str::uuid(),'source'=>'employer_interview_invite','event_key'=>'interview:'.$interview.':'.$scheduled->timestamp,'available_at'=>$available->copy()]);
                        abort_unless($message,422,'Template approval changed. Schedule without WhatsApp or refresh and try again.');
                        $available->addSeconds(10);$queued++;
                    } else $skipped++;
                    DB::table('employer_shortlist_event_recipients')->insert(['event_id'=>$event, 'candidate_id'=>$candidate->id, 'interview_id'=>$interview, 'message_id'=>$message?->id, 'skip_reason'=>$reason, 'created_at'=>now(), 'updated_at'=>now()]);
                }
                return ['event_id'=>$event, 'queued'=>$queued, 'skipped'=>$skipped, 'message'=>count($candidates)." interviews scheduled. $queued WhatsApp invitations queued; $skipped not sent. Candidates can respond in My interviews."];
            });
        });
        return response()->json($result, 201);
    }
    public function index(Request $request, int $id) {
        $job = $this->job($request, $id);
        $events = DB::table('employer_shortlist_events')->where('job_post_id', $job->id)->where('employer_id', $job->employer_id)->orderByDesc('id')->paginate(20);
        $groups = DB::table('employer_shortlist_event_recipients as r')->leftJoin('whatsapp_messages as m', 'm.id', '=', 'r.message_id')
            ->whereIn('r.event_id', $events->pluck('id'))->select('r.event_id')->selectRaw("COALESCE(m.status, 'skipped') as delivery_status, COUNT(*) as total")->groupBy('r.event_id', 'm.status')->get()->groupBy('event_id');
        $responses=DB::table('employer_shortlist_event_recipients as r')->join('interviews as i','i.id','=','r.interview_id')->whereIn('r.event_id',$events->pluck('id'))
            ->select('r.event_id')->selectRaw("COALESCE(i.attendance_response, 'pending') as response, COUNT(*) as total")->groupBy('r.event_id','i.attendance_response')->get()->groupBy('event_id');
        $events->getCollection()->transform(fn ($event) => [...(array)$event, 'counts'=>($groups[$event->id] ?? collect())->pluck('total', 'delivery_status'), 'responses'=>($responses[$event->id] ?? collect())->pluck('total','response')]);
        return response()->json($events)->header('Cache-Control', 'no-store');
    }
    public function show(Request $request, int $id, int $event) {
        $job = $this->job($request, $id);
        $record = DB::table('employer_shortlist_events')->where('job_post_id', $id)->where('employer_id', $job->employer_id)->find($event);
        abort_unless($record, 404);
        $rows = DB::table('employer_shortlist_event_recipients as r')->join('candidates as c', 'c.id', '=', 'r.candidate_id')->leftJoin('whatsapp_messages as m', 'm.id', '=', 'r.message_id')
            ->leftJoin('interviews as i','i.id','=','r.interview_id')->where('r.event_id', $event)->select('i.attendance_response','i.attendance_responded_at','i.attendance_source','r.interview_id','c.first_name', 'c.last_name', 'c.candidate_code', 'r.skip_reason', 'r.sent_at', 'r.delivered_at', 'r.read_at', 'm.status', 'm.status_timestamp', 'm.created_at as queued_at', 'm.updated_at as updated_at', 'm.error_message')->orderBy('r.id')->paginate(50);
        return response()->json(['event'=>$record, 'recipients'=>$rows])->header('Cache-Control', 'no-store');
    }
}
