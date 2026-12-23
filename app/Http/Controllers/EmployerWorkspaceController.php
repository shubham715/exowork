<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Auth, DB, Hash, Storage};
use Illuminate\Validation\{Rule, ValidationException};
use Illuminate\Support\Str;

class EmployerWorkspaceController extends Controller
{
    private function profileRules(): array {
        return [
            'name' => ['required','string','max:100'], 'legal_name' => ['required','string','max:255'],
            'industry' => ['required','string','max:80'], 'website' => ['nullable','url','max:255'],
            'description' => ['required','string','max:5000'],
            'gstin' => ['nullable','regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/'],
            'state' => ['required','string','max:80'], 'district' => ['required','string','max:80'],
            'address' => ['required','string','max:1000'], 'pincode' => ['required','digits:6'],
            'contact_name' => ['nullable','string','max:255'], 'contact_designation' => ['nullable','string','max:100'],
            'contact_phone' => ['nullable','string','max:30'], 'contact_department' => ['nullable','string','max:100'],
            'document' => ['nullable','file','mimes:pdf,jpg,jpeg,png','max:5120'],
        ];
    }
    public function register(Request $request) {
        $verification = app(\App\Services\AuthVerification::class);
        $testAccountPhone = $verification->requireRegistration($request, 'employer', (string) $request->input('phone'));
        $request->merge(['email' => strtolower(trim((string)$request->input('email'))), 'gstin' => ($request->filled('gstin') ? strtoupper(trim((string)$request->input('gstin'))) : null)]);
        $data = $request->validate([...$this->profileRules(),
            'industry'=>['nullable','string','max:80'], 'description'=>['nullable','string','max:5000'],
            'state'=>['nullable','string','max:80'], 'district'=>['nullable','string','max:80'],
            'address'=>['nullable','string','max:1000'], 'pincode'=>['nullable','digits:6'],
            'gstin' => [...$this->profileRules()['gstin'], Rule::unique('employers','gstin')],
            'account_name' => ['required','string','max:255'],
            'email' => ['required','email','max:255','unique:users,email'],
            'phone' => ['nullable','regex:/^[0-9]{10}$/','unique:users,phone'],
            'password' => ['required','string','min:8','confirmed'],
            'terms_accepted' => ['accepted'], 'privacy_accepted' => ['accepted'],
            'document' => ['nullable','file','mimes:pdf,jpg,jpeg,png','max:5120'],
            'website_check' => ['nullable','max:0'],
        ]);
        $path = $request->hasFile('document') ? $request->file('document')->store('employer-documents', 'local') : null;
        if ($request->hasFile('document')) abort_unless($path, 500, 'Document could not be stored.');
        try {
            $userId = DB::transaction(function () use ($request,$data,$path,$testAccountPhone) {
                if ($testAccountPhone !== null) {
                    $data['test_phone'] = $data['phone'];
                    $data['phone'] = $testAccountPhone;
                }
                $userId = DB::table('users')->insertGetId(['name'=>($data['account_name'] ?? $data['contact_name'] ?? $data['name']),'email'=>$data['email'],'phone'=>($data['phone'] ?? null),'test_phone'=>($data['test_phone'] ?? null),'password'=>Hash::make($data['password']),'status'=>'active','created_at'=>now(),'updated_at'=>now()]);
                $profile = array_intersect_key($data, $this->profileRules()); unset($profile['document']);
                $profile['contact_name'] = $data['contact_name'] ?? $data['account_name'];
                $profile['contact_phone'] = $data['contact_phone'] ?? $data['test_phone'] ?? $data['phone'] ?? null;
                $employerId = DB::table('employers')->insertGetId([...$profile,'email'=>$data['email'],'phone'=>($data['test_phone'] ?? $data['phone'] ?? null),'code'=>'pending-'.Str::uuid(),'status'=>'pending','document_path'=>$path,'document_name'=>$request->file('document')?->getClientOriginalName(),'terms_accepted_at'=>now(),'privacy_accepted_at'=>now(),'notice_version'=>'employer-v1','created_at'=>now(),'updated_at'=>now()]);
                DB::table('employers')->where('id', $employerId)->update(['code' => 'EXO-EMP-'.str_pad((string) $employerId, 6, '0', STR_PAD_LEFT)]);
                $role = DB::table('roles')->where('key','employer')->value('id');
                if (!$role) $role = DB::table('roles')->insertGetId(['key'=>'employer','name'=>'Employer','created_at'=>now(),'updated_at'=>now()]);
                DB::table('user_roles')->insert(['user_id'=>$userId,'role_id'=>$role]);
                DB::table('organization_memberships')->insert(['user_id'=>$userId,'employer_id'=>$employerId,'membership_role'=>'owner','status'=>'active','created_at'=>now(),'updated_at'=>now()]);
                $this->audit($request,'employer.registered','employer',$employerId,['status'=>'pending'],$userId);
                app(\App\Services\AdminEmail::class)->send(
                    'New employer registered', $data['name'], '/admin/employers?review='.$employerId,
                    ['New user account' => $data['email']], review: true, additionalRecipient: 'contact@exowork.in'
                );
                return $userId;
            });
        } catch (\Throwable $e) { if ($path) Storage::disk('local')->delete($path); throw $e; }
        Auth::guard('candidate')->logout(); Auth::guard('web')->loginUsingId($userId); $verification->consume($request);
        $request->session()->regenerate();
        return response()->json(['destination'=>'/employer/dashboard','csrf_token'=>csrf_token()],201);
    }
    public function employer(Request $request): object {
        abort_unless($request->user()?->fresh()?->status === 'active' && DB::table('user_roles')->join('roles','roles.id','=','user_roles.role_id')->where('user_roles.user_id',$request->user()->id)->where('roles.key','employer')->exists(),403);
        $row=DB::table('organization_memberships as m')->join('employers as e','e.id','=','m.employer_id')->where('m.user_id',$request->user()->id)->where('m.status','active')->whereNull('e.deleted_at')->select('e.*')->first();
        abort_unless($row,403,'No active employer membership.'); abort_if($row->status==='inactive',403,'Employer account is inactive.'); return $row;
    }
    private function photoPath(object $employer): string {
        return "employer-photos/{$employer->id}/photo";
    }

    public function photo(Request $request) {
        $path = $this->photoPath($this->employer($request));
        $disk = Storage::disk('local');
        abort_unless($disk->exists($path), 404);
        return $disk->response($path, 'photo', [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function updatePhoto(Request $request) {
        $employer = $this->employer($request);
        $request->validate(['photo' => ['required', 'file', 'max:3072', 'image', 'mimes:jpg,jpeg,png,webp']]);
        $path = $this->photoPath($employer);
        $temp = $request->file('photo')->store(dirname($path), 'local');
        abort_unless($temp, 500);
        $disk = Storage::disk('local');
        try {
            abort_unless($disk->move($temp, $path), 500);
        } finally {
            $disk->delete($temp);
        }
        return $this->identity($request);
    }

    private function publicProfile(object $e): array {
        $result=(array)$e; unset($result['document_path']);
        $disk = Storage::disk('local');
        $photo = $this->photoPath($e);
        $result['photo_url'] = $disk->exists($photo) ? '/employer-api/profile/photo?v='.$disk->checksum($photo) : null;
        $result['document_url']=$e->document_path?'/employer-api/document':null;
        $result['initials']=Str::upper(collect(explode(' ',$e->name))->take(2)->map(fn($word)=>Str::substr($word,0,1))->implode(''));
        return $result;
    }
    public function identity(Request $request) { return response()->json(['employer'=>$this->publicProfile($this->employer($request))]); }
    public function workspace(Request $request) {
        $e=$this->employer($request);
        $jobs=DB::table('job_posts')->where('employer_id',$e->id)->whereNull('deleted_at')
            ->select('job_posts.*')
            ->selectSub(DB::table('applications')->selectRaw('COUNT(*)')->whereColumn('applications.job_post_id','job_posts.id'), 'applications_count')
            ->orderByDesc('id')->get();
        $engagement = DB::table('job_engagement_events')->whereIn('job_post_id', $jobs->pluck('id'))
            ->selectRaw("job_post_id, SUM(CASE WHEN type = 'impression' THEN 1 ELSE 0 END) as impressions, SUM(CASE WHEN type = 'click' THEN 1 ELSE 0 END) as clicks")
            ->groupBy('job_post_id')->get()->keyBy('job_post_id');
        foreach ($jobs as $job) {
            $job->hiring_locations = \App\Services\JobLocations::additional($job);
            $job->requirements = json_decode($job->requirements ?? '{}') ?: (object) [];
            $job->screening_questions = \App\Services\ScreeningQuestions::normalize($job->screening_questions);
            $job->views_count = (int) ($engagement->get($job->id)->impressions ?? 0);
            $job->clicks_count = (int) ($engagement->get($job->id)->clicks ?? 0);
            $job->days_remaining = $job->application_deadline
                ? max(0, (int) now('Asia/Kolkata')->startOfDay()->diffInDays(\Illuminate\Support\Carbon::parse($job->application_deadline, 'Asia/Kolkata')->startOfDay(), false))
                : null;
        }
        $shortlisted = DB::table('job_candidate_profiles as p')
            ->join('job_posts as j', 'j.id', '=', 'p.job_post_id')
            ->join('candidates as c', 'c.id', '=', 'p.candidate_id')
            ->where('j.employer_id', $e->id)->whereNull('j.deleted_at')->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->whereNotNull('p.shortlisted_at')
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('job_candidate_skips as s')
                ->whereColumn('s.job_post_id', 'j.id')->whereColumn('s.candidate_id', 'c.id'))
            ->select('j.id as job_post_id', 'j.title', 'c.id as candidate_id', 'p.shortlisted_at', 'p.unlocked_at',
                'c.id as candidate_id', 'c.first_name', 'c.last_name', 'c.qualification',
                'c.training_course', 'c.experience_type', 'c.availability', 'c.district', 'c.state', 'c.skills')
            ->orderByDesc('p.shortlisted_at')->get();
        // Interview records are released once operations schedules an interview.
        $interviews=DB::table('interviews as i')->join('applications as a','a.id','=','i.application_id')->join('job_posts as j','j.id','=','a.job_post_id')->join('candidates as c','c.id','=','a.candidate_id')->where('j.employer_id',$e->id)->whereNull('j.deleted_at')->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))->select('i.id','i.scheduled_at','i.mode','i.location','i.status','i.attendance_response','i.attendance_responded_at','i.attendance_source','j.title','j.id as job_post_id','a.id as application_id','a.screening_answers','a.resume_name','c.id as candidate_id','c.first_name','c.last_name','c.candidate_code')->orderBy('i.scheduled_at')->get();
        $placements=DB::table('placement_outcomes as p')->join('applications as a','a.id','=','p.application_id')->join('job_posts as j','j.id','=','a.job_post_id')->join('candidates as c','c.id','=','a.candidate_id')->where('j.employer_id',$e->id)->whereNull('j.deleted_at')->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))->whereExists(fn($q)=>$q->selectRaw('1')->from('interviews as i')->whereColumn('i.application_id','a.id'))->select('p.id','p.status','p.expected_joining_on','p.joined_on','p.monthly_salary','p.updated_at','a.id as application_id','c.id as candidate_id','j.id as job_post_id','j.title','c.first_name','c.last_name','c.candidate_code')->get();
        $pool=app(\App\Services\EmployerCandidatePool::class)->records($e->id);
        $upcoming=$interviews->filter(fn($i)=>in_array($i->status,['scheduled','confirmed']) && \Illuminate\Support\Carbon::parse($i->scheduled_at,'UTC')->gte(now()));
        return response()->json(['employer'=>$this->publicProfile($e),'jobs'=>$jobs,'interviews'=>$interviews,'placements'=>$placements,'shortlisted'=>$shortlisted,'candidate_pool'=>$pool,'summary'=>['active_jobs'=>$jobs->whereIn('status',['active','published'])->count(),'draft_jobs'=>$jobs->where('status','draft')->count(),'candidates'=>$pool->pluck('candidate_id')->unique()->count(),'interviews'=>$upcoming->count(),'joined'=>$placements->whereNotNull('joined_on')->pluck('candidate_id')->unique()->count()]]);
    }
    public function updateProfile(Request $request) {
        $e = $this->employer($request);
        $sections = [
            'company' => ['name','legal_name','industry','website','description'],
            'contact' => ['contact_name','contact_designation','contact_phone','contact_department'],
            'address' => ['state','district','address','pincode'],
            'verification' => ['gstin','document'],
        ];
        $request->validate(['section' => ['sometimes','required','string',Rule::in(array_keys($sections))]]);
        $rules = $this->profileRules();
        $rules['gstin'][] = Rule::unique('employers','gstin')->ignore($e->id);
        if ($request->has('section')) {
            $rules = array_intersect_key($rules, array_flip($sections[$request->input('section')]));
        }
        if (is_string($request->input('gstin'))) {
            $request->merge(['gstin' => strtoupper(trim($request->input('gstin')))]);
        }
        $data = $request->validate($rules);
        $document = $data['document'] ?? null;
        unset($data['document']);
        $changed=false; foreach($data as $key=>$value) if((string)$value !== (string)$e->$key) $changed=true;
        if ($document) {
            $data['document_path'] = $document->store('employer-documents','local');
            abort_unless($data['document_path'], 500);
            $data['document_name'] = $document->getClientOriginalName();
            $changed = true;
        }
        if($changed) $data=[...$data,'status'=>'pending','verified_at'=>null,'verified_by_user_id'=>null,'review_remarks'=>null];
        try {
            DB::transaction(function() use($request,$e,$data){
                DB::table('employers')->where('id',$e->id)->update([...$data,'updated_at'=>now()]);
                if(isset($data['status'])) DB::table('job_posts')->where('employer_id',$e->id)->whereIn('status',['active','published'])->update(['status'=>'draft','updated_at'=>now()]);
                $this->audit($request,'employer.profile_updated','employer',$e->id,['status'=>$data['status']??$e->status]);
                if (($data['status'] ?? null) === 'pending') {
                    app(\App\Services\AdminEmail::class)->send('Employer profile updated for review', $data['name'] ?? $e->name, '/admin/employers?review='.$e->id, review: true);
                }
            });
        } catch (\Throwable $error) {
            if(isset($data['document_path'])) Storage::disk('local')->delete($data['document_path']);
            throw $error;
        }

        return $this->identity($request);
    }
    public function document(Request $request) { $e=$this->employer($request); return $this->download($e); }
    private function download(object $e) { abort_unless($e->document_path && Storage::disk('local')->exists($e->document_path),404); return Storage::disk('local')->download($e->document_path,$e->document_name); }
    public function saveJob(Request $request, ?int $id=null) {
        $e=$this->employer($request);
        $old=$id?DB::table('job_posts')->where('employer_id',$e->id)->whereNull('deleted_at')->find($id):null; if($id)abort_unless($old,404);
        $publish=$request->input('status')==='active'; $required=$publish?'required':'nullable';
        $internship = $request->input('job_type') === 'Internship';
        $experienced = $request->input('experience') === 'Experienced';
        $pay = $internship ? 'Stipend' : $request->input('salary_type');
        $range = in_array($pay, ['Fixed', 'Hourly'], true);
        $incentive = in_array($pay, ['Incentive-based', 'Fixed + incentive'], true);
        $amount = ['integer', 'min:0', 'max:4294967295'];
        $request->merge([
            'salary_type' => $pay,
            'salary_min' => $range || in_array($pay, ['Fixed + incentive', 'Stipend'], true) ? $request->input('salary_min') : null,
            'salary_max' => $range ? $request->input('salary_max') : null,
            'average_incentive' => $incentive ? $request->input('average_incentive') : null,
            'internship_months' => $internship ? $request->input('internship_months') : null,
            'experience_years' => $experienced ? $request->input('experience_years') : null,
            'night_shift' => in_array($request->input('job_type'), ['Full-Time', 'Part-Time'], true) ? $request->input('night_shift', false) : false,
        ]);
        $data=$request->validate([
            'title'=>['required','string','max:255'],'status'=>['required',Rule::in(['draft','active','paused','filled','closed'])],
            'description'=>[$required,'string','max:10000'],'industry'=>[$required,'string','max:80'],
            'state'=>[$required,'string','max:80'],'district'=>[$required,'string','max:80'],'location'=>[$required,'string','max:255'],
            'hiring_locations'=>['sometimes','array','list'],
            'hiring_locations.*'=>['required','array:state,district,location'],
            'hiring_locations.*.state'=>[$required,'string','max:80'],
            'hiring_locations.*.district'=>[$required,'string','max:80'],
            'hiring_locations.*.location'=>[$required,'string','max:255'],
            'openings'=>['required','integer','min:1','max:100000'],
            'salary_min'=>[$range || $internship || $pay === 'Fixed + incentive' ? $required : 'nullable', ...$amount],
            'salary_max'=>[$range ? $required : 'nullable', ...$amount, ...($request->filled('salary_min') ? ['gte:salary_min'] : [])],
            'average_incentive'=>[$incentive ? $required : 'nullable', ...$amount],
            'night_shift'=>['boolean'],
            'internship_months'=>[$internship ? $required : 'nullable','integer','between:1,120'],
            'experience_years'=>[$experienced ? $required : 'nullable','numeric','decimal:0,2','between:0.01,80'],
            'requirements'=>['nullable','array:industry,degree,gender,age_min,age_max,distance,languages,assets'],
            'requirements.industry'=>['nullable','string','max:1000'],
            'requirements.degree'=>['nullable','string','max:500'],
            'requirements.gender'=>['nullable',Rule::in(['Any','Female','Male'])],
            'requirements.age_min'=>['nullable','integer','between:18,100'],
            'requirements.age_max'=>['nullable','integer','between:18,100',...($request->filled('requirements.age_min') ? ['gte:requirements.age_min'] : [])],
            'requirements.distance'=>['nullable','integer','between:1,10000'],
            'requirements.languages'=>['nullable','string','max:1000'],
            'requirements.assets'=>['nullable','string','max:1000'],
            'description_format'=>['nullable','string','json','max:300000'],
            'responsibilities_format'=>['nullable','string','json','max:300000'],
            'department'=>[$required,'string','max:100'],'job_type'=>[$required,Rule::in(['Full-Time','Part-Time','Contract','Internship','Freelance'])],
            'workplace_type'=>[$required,Rule::in(['On-site','Remote','Hybrid','Field Job'])],
            'education'=>[$required,'string','max:255'],'experience'=>[$required,'string','max:255'],
            'salary_type'=>[$required,Rule::in($internship ? ['Stipend'] : ['Fixed','Hourly','Incentive-based','Fixed + incentive','Negotiable'])],
            'responsibilities'=>[$required,'string','max:5000'],'skills'=>['nullable','string','max:3000'],
            'benefits'=>['nullable','string','max:3000'],'screening_questions'=>['nullable', is_string($request->input('screening_questions')) ? 'string' : 'array', is_string($request->input('screening_questions')) ? 'max:3000' : 'max:20'],
            'screening_questions.*.question'=>['required','string','max:500'],
            'screening_questions.*.required'=>['required','boolean'],
            'screening_questions.*.type'=>['required',Rule::in(['text','yes_no','number'])],
            'application_deadline'=>[$required,'date',...($publish?['after_or_equal:'.now('Asia/Kolkata')->toDateString()]:[])],
        ]);
        if (array_key_exists('requirements', $data)) {
            $data['requirements'] = json_encode((object) array_filter($data['requirements'] ?? [], fn ($value) => $value !== null), JSON_THROW_ON_ERROR);
        }
        $data['screening_questions'] = json_encode(\App\Services\ScreeningQuestions::normalize($data['screening_questions'] ?? []));
        if (array_key_exists('hiring_locations', $data)) {
            $data['hiring_locations'] = json_encode($data['hiring_locations'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        }
        if($publish && $e->status!=='verified') throw ValidationException::withMessages(['status'=>'Your company must be verified before publishing jobs.']);
        if(!$id && in_array($data['status'],['paused','closed','filled'])) throw ValidationException::withMessages(['status'=>'Create a draft or publish a job first.']);
        DB::transaction(function() use($request,$e,$data,$old,$id){
            if($id) {
                $current=DB::table('job_posts')->where('employer_id',$e->id)->whereNull('deleted_at')->lockForUpdate()->find($id);
                abort_unless($current,404);
                abort_if($request->has('expected_updated_at') && $request->input('expected_updated_at') !== $current->updated_at,409,'This job changed. Reload it before saving.');
                if ($data['status'] === 'active' && !array_key_exists('hiring_locations', $data)) {
                    $locations = \App\Services\JobLocations::additional($current);
                    validator(['hiring_locations' => $locations], [
                        'hiring_locations.*.state' => 'required',
                        'hiring_locations.*.district' => 'required',
                        'hiring_locations.*.location' => 'required',
                    ])->validate();
                }
            }
            $row=[...$data,'updated_at'=>now()];
            if($data['status']==='active')$row['published_at']=$old?->published_at??now();
            if($id) DB::table('job_posts')->where('id',$id)->update($row);
            else $id=DB::table('job_posts')->insertGetId([...$row,'employer_id'=>$e->id,'created_by_user_id'=>$request->user()->id,'profile_credits'=>\App\Services\HiringCredits::defaultAllocation(),'created_at'=>now()]);
            $this->audit($request,'employer.job_saved','job_post',$id,['status'=>$data['status']]);
            if ($data['status'] === 'active' && !$old?->published_at) {
                app(\App\Services\AdminEmail::class)->send('New job published', $data['title'], '/admin/employers?review='.$e->id, ['Employer' => $e->name, 'Job ID' => $id]);
            }
        });
        return $this->workspace($request);
    }
    private function admin(Request $request,bool $manage=false): void { abort_unless($request->user()?->hasPermission('employers.manage') || (!$manage && $request->user()?->hasPermission('employers.view')),403); }
    public function adminIndex(Request $request) {
        return app(AdminEmployerAnalyticsController::class)->index($request);
    }
    public function adminDocument(Request $request,int $id) {
        $this->admin($request);$e=DB::table('employers')->whereNull('deleted_at')->find($id);abort_unless($e,404);
        if(!$request->boolean('preview')) return $this->download($e);
        abort_unless($e->document_path && Storage::disk('local')->exists($e->document_path),404);
        $mime=Storage::disk('local')->mimeType($e->document_path);
        if(!in_array($mime,['image/jpeg','image/png','application/pdf'],true)) return $this->download($e);
        return response()->file(Storage::disk('local')->path($e->document_path),['Content-Type'=>$mime,'X-Content-Type-Options'=>'nosniff','Cache-Control'=>'no-store, private'])->setContentDisposition('inline','verification-document.'.match($mime){'image/jpeg'=>'jpg','image/png'=>'png',default=>'pdf'});
    }
    public function review(Request $request,int $id) {
        $this->admin($request,true);
        abort_unless(DB::table('employers')->whereNull('deleted_at')->where('id',$id)->exists(),404);
        $data=$request->validate(['status'=>['required',Rule::in(['verified','rejected'])],'review_remarks'=>[$request->input('status')==='rejected'?'required':'nullable','string','max:255']]);
        $request->merge(['ids'=>[$id],'action'=>$data['status']==='verified'?'approve':'reject','remarks'=>$data['review_remarks']??null]);
        return app(AdminEmployerAnalyticsController::class)->bulk($request);
    }
    private function audit(Request $request,string $action,string $type,int $id,array $changes,?int $actor=null): void { DB::table('audit_logs')->insert(['actor_user_id'=>$actor??$request->user()?->id,'action'=>$action,'subject_type'=>$type,'subject_id'=>$id,'changes'=>json_encode($changes),'ip_address'=>$request->ip(),'created_at'=>now()]); }
}



