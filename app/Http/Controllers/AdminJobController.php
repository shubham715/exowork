<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminJobController extends Controller
{
    private function authorizeJobs(Request $request, bool $manage = false): void
    {
        $user = $request->user();
        $staff = DB::table('user_roles')->join('roles', 'roles.id', '=', 'user_roles.role_id')
            ->where('user_id', $user->id)->whereIn('roles.key', ['admin', 'superadmin', 'agent'])->exists();
        abort_unless($staff && ($user->hasPermission('jobs.manage') || (!$manage && $user->hasPermission('jobs.view'))), 403);
    }

    private function authorizeSettings(Request $request): void
    {
        abort_unless($request->user()?->hasPermission('masters.manage'), 403);
    }

    public function hiringSettings(Request $request)
    {
        $this->authorizeSettings($request);
        return response()->json(['default_profile_credits' => \App\Services\HiringCredits::defaultAllocation()]);
    }

    public function saveHiringSettings(Request $request)
    {
        $this->authorizeSettings($request);
        $data = $request->validate(['default_profile_credits' => 'required|integer|min:0|max:1000000']);
        DB::table('hiring_settings')->upsert(['id' => 1, ...$data], ['id'], ['default_profile_credits']);
        return $this->hiringSettings($request);
    }

    public function credits(Request $request, int $id)
    {
        $this->authorizeJobs($request, true);
        $data = $request->validate(['profile_credits' => 'required|integer|min:0|max:1000000', 'expected_credits' => 'required|integer|min:0']);
        DB::transaction(function () use ($request, $id, $data) {
            $job = DB::table('job_posts')->whereNull('deleted_at')->lockForUpdate()->find($id);
            abort_unless($job, 404);
            abort_if((int) $job->profile_credits !== (int) $data['expected_credits'], 409, 'The credit limit changed. Refresh the job and try again.');
            abort_if($data['profile_credits'] < $job->profile_credits_used, 422, 'The credit limit cannot be lower than credits already used.');
            DB::table('job_posts')->where('id', $id)->update(['profile_credits' => $data['profile_credits']]);
            DB::table('audit_logs')->insert([
                'actor_user_id' => $request->user()->id, 'action' => 'admin.job_credits_changed',
                'subject_type' => 'job_post', 'subject_id' => $id, 'ip_address' => $request->ip(),
                'changes' => json_encode(['before' => $job->profile_credits, 'after' => $data['profile_credits']]), 'created_at' => now(),
            ]);
        }, 3);
        return response()->json(['message' => 'Job credit limit updated.']);
    }

    public function editor(Request $request, ?int $id = null)
    {
        $this->authorizeJobs($request, true);
        $job = $id ? DB::table('job_posts')->whereNull('deleted_at')->find($id) : null;
        if ($id) abort_unless($job, 404);
        return response()->json(['job' => $job, 'employers' => DB::table('employers')->whereNull('deleted_at')->whereNotIn('status', ['inactive','rejected'])->orderBy('name')->get(['id','name','status'])])->header('Cache-Control','no-store, private');
    }

    public function save(Request $request, ?int $id = null)
    {
        $this->authorizeJobs($request, true);
        $publish = $request->input('status') === 'active';
        $required = $publish ? 'required' : 'nullable';
        $data=$request->validate([
            'title'=>['required','string','max:255'],'status'=>['required',Rule::in(['draft','active','paused','filled','closed'])],
            'description'=>[$required,'string','max:10000'],'industry'=>[$required,'string','max:80'],
            'state'=>[$required,'string','max:80'],'district'=>[$required,'string','max:80'],'location'=>[$required,'string','max:255'],
            'openings'=>['required','integer','min:1','max:100000'],
            'salary_min'=>['nullable','integer','min:0'],'salary_max'=>['nullable','integer','min:0','gte:salary_min'],
            'department'=>[$required,'string','max:100'],'job_type'=>[$required,Rule::in(['Full-Time','Part-Time','Contract','Internship','Freelance'])],
            'workplace_type'=>[$required,Rule::in(['On-site','Remote','Hybrid','Field Job'])],
            'education'=>[$required,'string','max:255'],'experience'=>[$required,'string','max:255'],
            'salary_type'=>[$required,Rule::in(['Fixed','Hourly','Incentive-based','Fixed + incentive','Stipend','Negotiable'])],
            'responsibilities'=>[$required,'string','max:5000'],'skills'=>['nullable','string','max:3000'],
            'benefits'=>['nullable','string','max:3000'],'screening_questions'=>['nullable', is_string($request->input('screening_questions')) ? 'string' : 'array', is_string($request->input('screening_questions')) ? 'max:3000' : 'max:20'],
            'screening_questions.*.question'=>['required','string','max:500'],
            'screening_questions.*.required'=>['required','boolean'],
            'screening_questions.*.type'=>['required',Rule::in(['text','yes_no','number'])],
            'application_deadline'=>[$required,'date',...($publish?['after_or_equal:'.now('Asia/Kolkata')->toDateString()]:[])],
        ]);
        $employerId = $request->validate(['employer_id'=>'required|integer'])['employer_id'];
        $data['screening_questions'] = json_encode(\App\Services\ScreeningQuestions::normalize($data['screening_questions'] ?? []));
        $savedId = DB::transaction(function () use ($request, $id, $data, $publish, $employerId) {
            $old = $id ? DB::table('job_posts')->whereNull('deleted_at')->lockForUpdate()->find($id) : null;
            if ($id) abort_unless($old, 404);
            $employer = DB::table('employers')->whereNull('deleted_at')->lockForUpdate()->find($employerId);
            abort_unless($employer, 422, 'Choose an existing employer.');
            abort_if($old && $old->employer_id != $employerId, 422, 'The employer of an existing job cannot be changed.');
            abort_if($publish && $employer->status !== 'verified', 422, 'Verify the employer before publishing this job.');
            abort_if(!$id && !in_array($data['status'], ['draft','active']), 422, 'Create a draft or publish a job first.');
            if ($old) $request->validate(['expected_updated_at' => 'present|nullable|string']);
            abort_if($old && $old->updated_at !== $request->input('expected_updated_at'), 409, 'This job changed. Reload before saving.');
            $values = [...$data, 'updated_at'=>now()];
            if ($publish) $values['published_at'] = $old?->published_at ?? now();
            if ($id) { DB::table('job_posts')->where('id',$id)->update($values); $saved = $id; }
            else $saved = DB::table('job_posts')->insertGetId([...$values,'employer_id'=>$employerId,'created_by_user_id'=>$request->user()->id,'profile_credits'=>\App\Services\HiringCredits::defaultAllocation(),'created_at'=>now()]);
            DB::table('audit_logs')->insert(['actor_user_id'=>$request->user()->id,'action'=>'admin.job_saved','subject_type'=>'job_post','subject_id'=>$saved,'changes'=>json_encode(['status'=>$data['status']]),'ip_address'=>$request->ip(),'created_at'=>now()]);
            return $saved;
        });
        return response()->json(['job'=>DB::table('job_posts')->find($savedId),'message'=>'Job saved.']);
    }

    public function index(Request $request)
    {
        $this->authorizeJobs($request);
        $jobs = DB::table('job_posts as j')->join('employers as e', 'e.id', '=', 'j.employer_id')
            ->whereNull('j.deleted_at')->whereNull('e.deleted_at')->select('j.*', 'e.name as company')->orderByDesc('j.id')->get();
        return response()->json(['jobs' => $jobs, 'can_manage' => $request->user()->hasPermission('jobs.manage')]);
    }

    public function status(Request $request, int $id)
    {
        return $this->mutate($request, $id, false);
    }

    public function destroy(Request $request, int $id)
    {
        return $this->mutate($request, $id, true);
    }

    private function mutate(Request $request, int $id, bool $delete)
    {
        $this->authorizeJobs($request, true);
        $data = $request->validate($delete ? ['confirmation' => ['required', 'in:DELETE']] : [
            'status' => ['required', Rule::in(['active', 'paused'])],
            'expected_status' => ['required', 'string'],
        ]);
        DB::transaction(function () use ($request, $id, $delete, $data) {
            $job = DB::table('job_posts')->whereNull('deleted_at')->lockForUpdate()->find($id);
            abort_unless($job, 404);
            $employer = DB::table('employers')->whereNull('deleted_at')->lockForUpdate()->find($job->employer_id);
            abort_unless($employer, 404);
            if (!$delete) {
                abort_if($job->status !== $data['expected_status'], 409, 'This job changed. Refresh the list and try again.');
                if ($data['status'] === 'active') {
                    if ($employer->status !== 'verified') {
                        throw ValidationException::withMessages(['status' => 'Verify the employer before activating this job.']);
                    }
                    $rules = [];
                    foreach (['title', 'description', 'industry', 'state', 'district', 'location', 'department', 'education', 'experience', 'responsibilities'] as $field) {
                        $rules[$field] = ['required', 'string'];
                    }
                    $rules += [
                        'openings' => ['required', 'integer', 'min:1', 'max:100000'],
                        'salary_min' => ['nullable', 'integer', 'min:0'],
                        'salary_max' => ['nullable', 'integer', 'min:0', 'gte:salary_min'],
                        'job_type' => ['required', Rule::in(['Full-Time','Part-Time','Contract','Internship','Freelance'])],
                        'workplace_type' => ['required', Rule::in(['On-site','Remote','Hybrid','Field Job'])],
                        'salary_type' => ['required', Rule::in(['Fixed','Hourly','Incentive-based','Fixed + incentive','Stipend','Negotiable'])],
                        'application_deadline' => ['required', 'date', 'after_or_equal:'.now('Asia/Kolkata')->toDateString()],
                    ];
                    Validator::make((array) $job, $rules)->validate();
                }
            }
            $changes = ['status' => $delete ? 'closed' : $data['status'], 'updated_at' => now()];
            if ($delete) $changes['deleted_at'] = now();
            elseif ($data['status'] === 'active' && !$job->published_at) $changes['published_at'] = now();
            DB::table('job_posts')->where('id', $id)->update($changes);
            DB::table('audit_logs')->insert([
                'actor_user_id' => $request->user()->id, 'action' => $delete ? 'admin.job_deleted' : 'admin.job_status_changed',
                'subject_type' => 'job_post', 'subject_id' => $id,
                'changes' => json_encode(['before' => ['status' => $job->status], 'after' => $changes]),
                'ip_address' => $request->ip(), 'created_at' => now(),
            ]);
        });
        return response()->json(['message' => $delete ? 'Job deleted. Application history has been preserved.' : 'Job status updated.']);
    }
}
