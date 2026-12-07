<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class EmploymentWorkflowController extends Controller
{
    private function admin(Request $request, bool $write = false): void
    {
        app(WhatsAppController::class)->admin($request, $write);
    }

    public function candidate(Request $request)
    {
        $c = $request->user('candidate')?->fresh();
        abort_unless($c && $c->profile_status === 'active' && ! $c->deleted_at, 403);
        $applications = DB::table('applications as a')->join('job_posts as j', 'j.id', '=', 'a.job_post_id')->where('a.candidate_id', $c->id)->select('a.id', 'a.status', 'a.interview_availability', 'a.submitted_at', 'j.id as job_post_id', 'j.title', 'j.district', 'j.state', 'j.salary_min', 'j.salary_max', 'j.salary_type', 'j.job_type')->get();
        $interviews = DB::table('interviews as i')->join('applications as a', 'a.id', '=', 'i.application_id')->join('job_posts as j', 'j.id', '=', 'a.job_post_id')->join('employers as e', 'e.id', '=', 'j.employer_id')->where('a.candidate_id', $c->id)->select('i.*', 'j.id as job_post_id', 'j.title', 'j.district', 'j.state', 'e.name as employer_name', 'e.contact_name', 'e.contact_phone')->get();
        $placements = DB::table('placement_outcomes as p')->join('applications as a', 'a.id', '=', 'p.application_id')->join('job_posts as j', 'j.id', '=', 'a.job_post_id')->join('employers as e', 'e.id', '=', 'j.employer_id')->where('a.candidate_id', $c->id)->select('p.*', 'j.title', 'j.district', 'j.state', 'e.name as employer_name')->get();
        // Employer shortlists exist before a candidate submits an application.
        // Keep them distinct so viewing a shortlist never creates an application.
        $shortlists = DB::table('job_candidate_profiles as r')
            ->join('job_posts as j', 'j.id', '=', 'r.job_post_id')
            ->join('employers as e', 'e.id', '=', 'j.employer_id')
            ->where('r.candidate_id', $c->id)->whereNotNull('r.shortlisted_at')
            ->whereNull('j.deleted_at')->whereNull('e.deleted_at')->where('e.status', 'verified')
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_candidate_skips as s')->whereColumn('s.job_post_id', 'j.id')->where('s.candidate_id', $c->id))
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('applications as a')->whereColumn('a.job_post_id', 'j.id')->where('a.candidate_id', $c->id))
            ->select('j.id as job_post_id', 'j.title', 'j.district', 'j.state', 'j.salary_min', 'j.salary_max', 'j.salary_type', 'j.job_type', 'r.shortlisted_at')->orderByDesc('r.shortlisted_at')->get();
        foreach ($interviews as $interview) {
            $interview->scheduled_at = $interview->scheduled_at ? \Carbon\Carbon::parse($interview->scheduled_at, 'UTC')->toIso8601String() : null;
        }
        $responses = DB::table('retention_responses')->whereIn('placement_outcome_id', $placements->pluck('id'))->get();
        return response()->json(['candidate' => $c->only(['first_name', 'job_interest_status', 'whatsapp_consent', 'call_consent', 'sms_consent', 'email_consent']), 'shortlists' => $shortlists, 'applications' => $applications, 'interviews' => $interviews, 'placements' => $placements, 'responses' => $responses])->header('Cache-Control', 'no-store');
    }

    public function respond(Request $request)
    {
        $c = $request->user('candidate')?->fresh();
        abort_unless($c && $c->profile_status === 'active' && ! $c->deleted_at, 403);
        if ($request->input('kind') === 'preferences') {
            $values = $request->validate([
                'call_consent' => 'required|boolean', 'sms_consent' => 'required|boolean',
                'whatsapp_consent' => 'required|boolean', 'email_consent' => 'required|boolean',
            ]);
            DB::transaction(function () use ($c, $values, $request) {
                $current = \App\Models\Candidate::whereKey($c->id)->lockForUpdate()->firstOrFail();
                foreach ($values as $field => $granted) {
                    if ((bool) $current->{$field} === (bool) $granted) continue;
                    DB::table('candidate_consents')->insert([
                        'candidate_id' => $c->id, 'purpose' => str_replace('_consent', '', $field),
                        'granted' => $granted, 'notice_version' => '1.0', 'source' => 'candidate_preferences',
                        'ip_address' => $request->ip(), 'recorded_at' => now(), 'created_at' => now(), 'updated_at' => now(),
                    ]);
                    if ($field === 'whatsapp_consent' && $granted) {
                        DB::table('whatsapp_opt_outs')->where('recipient', app(\App\Services\WhatsAppCloud::class)->recipient($current->whatsapp))->delete();
                    }
                }
                DB::table('candidates')->where('id', $c->id)->update([...$values, 'updated_at' => now()]);
            });
            return response()->json(['message' => 'Communication preferences saved.']);
        }
        $data = $request->validate(['kind' => ['required', Rule::in(['interest', 'availability', 'attendance', 'retention'])], 'id' => 'nullable|integer|min:1', 'status' => 'required|string|max:30', 'day' => ['nullable', Rule::in([3, 7, 15, 30, 90])], 'notes' => 'nullable|string|max:2000']);
        DB::transaction(function () use ($c, $data) {
            if ($data['kind'] === 'interest') {
                abort_unless(in_array($data['status'], ['interested', 'not_interested']), 422);
                DB::table('candidates')->where('id', $c->id)->update(['job_interest_status' => $data['status'], 'updated_at' => now()]);
                return;
            }
            if ($data['kind'] === 'availability') {
                abort_unless(in_array($data['status'], ['within_3_days', 'within_7_days', 'later']), 422);
                $row = DB::table('applications')->where('candidate_id', $c->id)->find($data['id'] ?? 0);
                abort_unless($row, 404);
                DB::table('applications')->where('id', $row->id)->update(['interview_availability' => $data['status'], 'updated_at' => now()]);
                $this->task($c->id, $row->id, 'availability:'.$row->id, 'Candidate availability: '.str_replace('_', ' ', $data['status']).'. Call to finalise interview.');
            } elseif ($data['kind'] === 'attendance') {
                abort_unless(in_array($data['status'], ['confirmed', 'needs_help', 'cannot_attend']), 422);
                $row = DB::table('interviews as i')->join('applications as a', 'a.id', '=', 'i.application_id')->where('a.candidate_id', $c->id)->where('i.id', $data['id'] ?? 0)->select('i.*')->first();
                abort_unless($row && in_array($row->status, ['scheduled', 'confirmed']) && $row->scheduled_at > now()->toDateTimeString(), 422, 'This interview is no longer open for confirmation.');
                abort_unless(app(\App\Services\InterviewAttendance::class)->respond($c->id,$row->id,$data['status'],'portal'),422,'This interview is no longer open for confirmation.');
                if ($data['status'] !== 'confirmed') $this->task($c->id, $row->application_id, 'attendance:'.$row->id, 'Interview response: '.str_replace('_', ' ', $data['status']).'. '.($data['notes'] ?? ''));
            } else {
                abort_unless(in_array($data['status'], ['still_employed', 'needs_help', 'left']) && ! empty($data['day']), 422);
                $row = DB::table('placement_outcomes as p')->join('applications as a', 'a.id', '=', 'p.application_id')->where('a.candidate_id', $c->id)->where('p.id', $data['id'] ?? 0)->select('p.*')->first();
                abort_unless($row && $row->joined_on && \Carbon\Carbon::parse($row->joined_on, 'Asia/Kolkata')->addDays($data['day'])->lte(now('Asia/Kolkata')), 422, 'This check-in is not due yet.');
                DB::table('retention_responses')->updateOrInsert(['placement_outcome_id' => $row->id, 'day' => $data['day']], ['status' => $data['status'], 'notes' => $data['notes'] ?? null, 'created_at' => now(), 'updated_at' => now()]);
                if ($data['status'] !== 'still_employed') $this->task($c->id, $row->application_id, 'retention:'.$row->id.':'.$data['day'], 'High-risk employment check-in: '.str_replace('_', ' ', $data['status']).'. '.($data['notes'] ?? ''));
            }
        });
        return response()->json(['message' => 'Response saved. The EXOWORK team can now follow up.']);
    }

    private function task(int $candidate, int $application, string $key, string $notes): void
    {
        app(\App\Services\EmploymentFollowups::class)->create($candidate, $application, $key, $notes);
    }

    public function index(Request $request)
    {
        $this->admin($request);
        $request->validate(['type'=>'nullable|in:matching,interviews,joining,retention,crm','queue'=>'nullable|in:pending,overdue,upcoming,unconfirmed','status'=>'nullable|string|max:30','search'=>'nullable|string|max:150','page'=>'nullable|integer|min:1','days'=>'nullable|integer|in:7,30,90']);
        $type=$request->input('type','matching');
        $base=DB::table('applications as a')->join('candidates as c','c.id','=','a.candidate_id')->join('job_posts as j','j.id','=','a.job_post_id')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'));
        $queries=[
            'applications'=>(clone $base)->whereNull('j.deleted_at')->select('a.*','c.first_name','c.last_name','c.candidate_code','j.title')->orderByDesc('a.id'),
            'interviews'=>(clone $base)->join('interviews as i','i.application_id','=','a.id')->select('i.*','c.first_name','c.last_name','c.candidate_code','j.title')->orderByDesc('i.scheduled_at')->orderByDesc('i.id'),
            'placements'=>(clone $base)->join('placement_outcomes as p','p.application_id','=','a.id')->select('p.*','c.first_name','c.last_name','c.candidate_code','j.title')->orderByDesc('p.updated_at')->orderByDesc('p.id'),
            'followups'=>DB::table('candidate_followups as f')->join('candidates as c','c.id','=','f.candidate_id')->join('users as u','u.id','=','f.agent_id')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))->select('f.*','c.first_name','c.last_name','c.candidate_code','u.name as owner')->orderByDesc('f.id'),
        ];
        $key=match($type){'interviews'=>'interviews','joining','retention'=>'placements','crm'=>'followups',default=>'applications'};
        $alias=match($key){'interviews'=>'i','placements'=>'p','followups'=>'f',default=>'a'};
        $query=$queries[$key];
        if($request->filled('status')) $query->where("$alias.status",$request->input('status'));
        if($request->filled('search')) { $needle='%'.$request->input('search').'%';$query->where(fn($q)=>$q->where('c.first_name','like',$needle)->orWhere('c.last_name','like',$needle)->orWhere('c.candidate_code','like',$needle)->orWhere($key==='followups'?'u.name':'j.title','like',$needle)); }
        if($type==='interviews' && in_array($request->input('queue'),['upcoming','unconfirmed'])) {
            $query->where('i.scheduled_at','>=',now())->whereIn('i.status',['scheduled','confirmed']);
            if($request->input('queue')==='unconfirmed') $query->where('i.status','scheduled')->where(fn($q)=>$q->whereNull('i.attendance_response')->orWhere('i.attendance_response','!=','confirmed'));
        }
        if($type==='joining' && $request->input('queue')==='pending') $query->whereIn('p.status',['selected','joining_pending'])->whereNull('p.joined_on');
        if($type==='crm' && $request->input('queue')==='overdue') $query->where('f.status','open')->where('f.due_at','<=',now());
        if($request->filled('days')) {
            $start=now('Asia/Kolkata')->startOfDay()->subDays((int)$request->input('days')-1);
            if($key==='placements') $query->whereBetween('p.joined_on',[$start->toDateString(),now('Asia/Kolkata')->toDateString()]);
            else $query->where($key==='interviews'?'i.scheduled_at':"$alias.created_at",'>=',$start->utc());
        }
        $page=$query->paginate(50);
        $result=[];
        foreach($queries as $name=>$q) $result[$name]=$name===$key?$page->items():$q->limit(200)->get();
        $result['responses']=DB::table('retention_responses')->whereIn('placement_outcome_id',collect($result['placements'])->pluck('id'))->get();
        $result['interest_counts']=DB::table('candidates')->whereNull('deleted_at')->where(fn($q)=>$q->whereNull('call_status')->orWhere('call_status','!=','not_looking'))->selectRaw('job_interest_status,count(*) as total')->groupBy('job_interest_status')->pluck('total','job_interest_status');
        $result['pagination']=['total'=>$page->total(),'current_page'=>$page->currentPage(),'last_page'=>$page->lastPage()];
        return response()->json($result)->header('Cache-Control','no-store, private');
    }

    public function save(Request $request)
    {
        $this->admin($request, true);
        $data = $request->validate(['kind' => ['required', Rule::in(['interview', 'placement', 'followup'])], 'id' => 'nullable|integer|min:1', 'application_id' => 'nullable|integer|exists:applications,id', 'scheduled_at' => 'nullable|date', 'location' => 'nullable|string|max:255', 'mode' => ['nullable', Rule::in(['Online', 'On-site', 'Phone'])], 'status' => 'required|string|max:30', 'joined_on' => 'nullable|date_format:Y-m-d|before_or_equal:today', 'expected_joining_on' => 'nullable|date_format:Y-m-d', 'notes' => 'nullable|string|max:2000']);
        $id = DB::transaction(function () use ($data, $request) {
            if (in_array($data['kind'], ['interview','placement'])) {
                $application = DB::table('applications as a')->join('candidates as c','c.id','=','a.candidate_id')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))->where('a.id',$data['application_id'] ?? 0)->select('a.id')->lockForUpdate()->first();
                abort_unless($application, 422, 'Choose an application for an existing, available candidate.');
            }
            if ($data['kind'] === 'interview') {
                abort_unless(! empty($data['application_id']) && ! empty($data['scheduled_at']) && ! empty($data['location']) && in_array($data['status'], ['scheduled', 'confirmed', 'completed', 'no_show', 'cancelled']), 422, 'Choose application, date, location and a valid interview status.');
                if (in_array($data['status'], ['scheduled', 'confirmed'])) abort_unless(\Carbon\Carbon::parse($data['scheduled_at'], 'Asia/Kolkata')->isFuture(), 422, 'Choose a future interview date.');
                $values = ['application_id' => $data['application_id'], 'scheduled_at' => \Carbon\Carbon::parse($data['scheduled_at'], 'Asia/Kolkata')->utc(), 'location' => $data['location'], 'mode' => $data['mode'] ?? 'On-site', 'status' => $data['status'], 'notes' => $data['notes'] ?? null, 'agent_id' => $request->user()->id, 'updated_at' => now()];
                if (! empty($data['id'])) {
                    $old = DB::table('interviews')->find($data['id']); abort_unless($old && (int)$old->application_id === (int)$data['application_id'], 404);
                    if (\Carbon\Carbon::parse($old->scheduled_at,'UTC')->timestamp !== \Carbon\Carbon::parse($values['scheduled_at'])->timestamp || $old->location !== $values['location']) $values += ['attendance_response'=>null,'attendance_responded_at'=>null,'attendance_source'=>null];
                    DB::table('interviews')->where('id', $old->id)->update($values); return $old->id;
                }
                return DB::table('interviews')->insertGetId([...$values, 'created_at' => now()]);
            }
            if ($data['kind'] === 'placement') {
                abort_unless(! empty($data['application_id']) && in_array($data['status'], ['selected', 'rejected', 'joining_pending', 'joined']), 422);
                abort_if($data['status'] === 'joined' && empty($data['joined_on']), 422, 'Record the actual joining date.');
                $old = DB::table('placement_outcomes')->where('application_id',$data['application_id'])->lockForUpdate()->first();
                if (!empty($data['id'])) abort_unless($old && (int)$old->id === (int)$data['id'], 404);

                DB::table('placement_outcomes')->updateOrInsert(['application_id' => $data['application_id']], ['status' => $data['status'], 'joined_on' => $data['status'] === 'joined' ? $data['joined_on'] : null, 'expected_joining_on' => $data['expected_joining_on'] ?? null, 'verified_at' => now(), 'verified_by_user_id' => $request->user()->id, 'created_at' => $old?->created_at ?? now(), 'updated_at' => now()]);
                return DB::table('placement_outcomes')->where('application_id', $data['application_id'])->value('id');
            }
            abort_unless(! empty($data['id']) && in_array($data['status'], ['open', 'completed']), 422);
            abort_unless(DB::table('candidate_followups as f')->join('candidates as c','c.id','=','f.candidate_id')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))->where('f.id', $data['id'])->exists(), 404);
            DB::table('candidate_followups')->where('id', $data['id'])->update(['status' => $data['status'], 'completed_at' => $data['status'] === 'completed' ? now() : null, 'notes' => $data['notes'] ?? null, 'updated_at' => now()]);
            return $data['id'];
        });
        DB::table('audit_logs')->insert(['actor_user_id' => $request->user()->id, 'action' => 'employment.'.$data['kind'].'_saved', 'subject_type' => $data['kind'], 'subject_id' => $id, 'changes' => json_encode(['status' => $data['status']]), 'ip_address' => $request->ip(), 'created_at' => now()]);
        return response()->json(['message' => 'Saved. Approved WhatsApp workflow notifications will be queued by the scheduler.']);
    }
}
