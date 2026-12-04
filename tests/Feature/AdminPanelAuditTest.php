<?php
namespace Tests\Feature;
use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminPanelAuditTest extends TestCase
{
    use RefreshDatabase;
    private User $admin;
    private int $center;
    private int $employer;
    private int $job;
    private int $candidate;
    private int $application;
    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(\Carbon\Carbon::parse('2026-12-03 08:00:00','UTC'));
        $this->seed(PlatformRolesSeeder::class);
        $this->admin=User::factory()->create();
        DB::table('user_roles')->insert(['user_id'=>$this->admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
        $this->admin=$this->admin->fresh();
        $this->actingAs($this->admin);
        $this->center=DB::table('training_centers')->insertGetId(['name'=>'Audit Center','code'=>'AUDIT-CENTER','state'=>'Rajasthan','district'=>'Jaipur','status'=>'pending','created_at'=>now(),'updated_at'=>now()]);
        $this->employer=DB::table('employers')->insertGetId(['name'=>'Audit Employer','code'=>'AUDIT-EMP','status'=>'verified','created_at'=>now(),'updated_at'=>now()]);
        $this->job=DB::table('job_posts')->insertGetId(['title'=>'Audit Role','employer_id'=>$this->employer,'status'=>'active','created_at'=>now(),'updated_at'=>now()]);
        $this->candidate=DB::table('candidates')->insertGetId(['candidate_code'=>'AUDIT-CAN','first_name'=>'Audit','last_name'=>'Learner','whatsapp'=>'9876543299','gender'=>'Female','age'=>22,'qualification'=>'12th','state'=>'Rajasthan','district'=>'Jaipur','current_location'=>'Jaipur','permanent_location'=>'Jaipur','preferred_locations'=>'[]','relocation_preference'=>'Yes','skills'=>'Retail','experience_type'=>'Fresher','expected_monthly_salary'=>10000,'availability'=>'Yes','preferred_industry'=>'Retail','languages'=>'[]','training_status'=>'Completed','training_center_id'=>$this->center,'created_at'=>now(),'updated_at'=>now()]);
        $this->application=DB::table('applications')->insertGetId(['candidate_id'=>$this->candidate,'job_post_id'=>$this->job,'status'=>'interested','created_at'=>now(),'updated_at'=>now()]);
    }
    public function test_pending_queues_match_dashboard_and_completed_actions_remove_records(): void
    {
        $interview=DB::table('interviews')->insertGetId(['application_id'=>$this->application,'status'=>'scheduled','scheduled_at'=>now()->addDay(),'location'=>'Jaipur','created_at'=>now(),'updated_at'=>now()]);
        $placement=DB::table('placement_outcomes')->insertGetId(['application_id'=>$this->application,'status'=>'joining_pending','created_at'=>now()->subMonth(),'updated_at'=>now()]);
        $call=DB::table('candidate_followups')->insertGetId(['candidate_id'=>$this->candidate,'agent_id'=>$this->admin->id,'channel'=>'call','status'=>'open','due_at'=>now()->subDay(),'created_at'=>now(),'updated_at'=>now()]);
        $this->getJson('/admin-api/dashboard')->assertOk()->assertJsonPath('actions.interviews',1)->assertJsonPath('actions.joining',1)->assertJsonPath('actions.followups',1);
        $this->getJson('/admin-api/employment?type=interviews&queue=unconfirmed')->assertOk()->assertJsonPath('pagination.total',1)->assertJsonPath('interviews.0.id',$interview);
        $this->postJson('/admin-api/employment',['kind'=>'interview','id'=>$interview,'application_id'=>$this->application,'status'=>'confirmed','scheduled_at'=>now('Asia/Kolkata')->addDay()->format('Y-m-d H:i:s'),'location'=>'Jaipur'])->assertOk();
        $this->getJson('/admin-api/employment?type=interviews&queue=unconfirmed')->assertJsonPath('pagination.total',0);
        $this->getJson('/admin-api/employment?type=joining&queue=pending')->assertJsonPath('pagination.total',1)->assertJsonPath('placements.0.id',$placement);
        $this->postJson('/admin-api/employment',['kind'=>'placement','id'=>$placement,'application_id'=>$this->application,'status'=>'joined','joined_on'=>'2026-12-03'])->assertOk();
        $this->assertDatabaseHas('placement_outcomes',['id'=>$placement,'created_at'=>now()->subMonth()->toDateTimeString(),'joined_on'=>'2026-12-03']);
        $this->getJson('/admin-api/employment?type=joining&queue=pending')->assertJsonPath('pagination.total',0);
        $this->getJson('/admin-api/employment?type=crm&queue=overdue')->assertJsonPath('pagination.total',1)->assertJsonPath('followups.0.id',$call);
        $this->postJson('/admin-api/employment',['kind'=>'followup','id'=>$call,'status'=>'completed'])->assertOk();
        $this->getJson('/admin-api/dashboard')->assertJsonPath('actions.interviews',0)->assertJsonPath('actions.joining',0)->assertJsonPath('actions.followups',0)->assertJsonPath('summary.joined',1);
        $this->assertDatabaseHas('audit_logs',['action'=>'employment.followup_saved','subject_id'=>$call]);
    }
    public function test_queues_paginate_all_records_and_search_before_limiting(): void
    {
        for($i=0;$i<205;$i++) DB::table('interviews')->insert(['application_id'=>$this->application,'status'=>'scheduled','scheduled_at'=>now()->addDays($i+1),'location'=>'Jaipur','created_at'=>now(),'updated_at'=>now()]);
        $this->getJson('/admin-api/employment?type=interviews&queue=unconfirmed&page=5')->assertOk()->assertJsonPath('pagination.total',205)->assertJsonCount(5,'interviews');
        $this->getJson('/admin-api/employment?type=interviews&search=missing')->assertJsonPath('pagination.total',0);
        DB::table('candidates')->where('id',$this->candidate)->update(['deleted_at'=>now()]);
        $this->getJson('/admin-api/employment?type=interviews&queue=unconfirmed')->assertJsonPath('pagination.total',0);
        $this->getJson('/admin-api/dashboard')->assertJsonPath('actions.interviews',0);
        $this->postJson('/admin-api/employment',['kind'=>'placement','application_id'=>$this->application,'status'=>'joined','joined_on'=>'2026-12-03'])->assertUnprocessable();
    }
    public function test_reports_use_actual_distinct_students_and_filters(): void
    {
        foreach(['scheduled','completed'] as $status) DB::table('interviews')->insert(['application_id'=>$this->application,'status'=>$status,'scheduled_at'=>now(),'created_at'=>now(),'updated_at'=>now()]);
        DB::table('placement_outcomes')->insert(['application_id'=>$this->application,'status'=>'joined','joined_on'=>'2026-12-03','created_at'=>now(),'updated_at'=>now()]);
        $this->getJson('/admin-api/reports?days=7')->assertOk()->assertJsonPath('summary.registered',1)->assertJsonPath('summary.applied',1)->assertJsonPath('summary.interviews',1)->assertJsonPath('summary.joined',1)->assertJsonPath('centers.0.interviews',1)->assertJsonPath('centers.0.joined',1);
        $this->getJson('/admin-api/reports?employer_id=999999')->assertOk()->assertJsonPath('summary.applied',0)->assertJsonPath('summary.joined',0);
        $this->getJson('/admin-api/reports?days=8')->assertUnprocessable();
        $user=User::factory()->create();$this->actingAs($user)->getJson('/admin-api/reports')->assertForbidden();
    }
    public function test_job_editor_saves_real_drafts_and_rejects_invalid_publishing_and_stale_edits(): void
    {
        $this->getJson('/admin-api/jobs/editor')->assertOk()->assertJsonPath('employers.0.id',$this->employer);
        $data=['employer_id'=>$this->employer,'title'=>'Real Draft','openings'=>3,'status'=>'draft'];
        $saved=$this->postJson('/admin-api/jobs',$data)->assertOk()->assertJsonPath('job.title','Real Draft')->json('job');
        $this->assertDatabaseHas('job_posts',['id'=>$saved['id'],'title'=>'Real Draft','openings'=>3,'status'=>'draft']);
        $this->putJson('/admin-api/jobs/'.$saved['id'],[...$data,'title'=>'Changed','expected_updated_at'=>$saved['updated_at']])->assertOk()->assertJsonPath('job.title','Changed');
        $this->putJson('/admin-api/jobs/'.$saved['id'],[...$data,'expected_updated_at'=>'2000-01-01 00:00:00'])->assertConflict();
        $this->postJson('/admin-api/jobs',[...$data,'status'=>'active'])->assertUnprocessable();
        $this->postJson('/admin-api/jobs',[...$data,'employer_id'=>999999])->assertUnprocessable();
        $complete=[...$data,'status'=>'active','title'=>'Published from admin','description'=>'Real description','industry'=>'Retail','state'=>'Rajasthan','district'=>'Jaipur','location'=>'Jaipur','department'=>'Sales','education'=>'12th','experience'=>'Fresher','responsibilities'=>'Sales','skills'=>'Customer service','job_type'=>'Full-Time','workplace_type'=>'On-site','salary_type'=>'Fixed','application_deadline'=>now()->addMonth()->toDateString()];
        $published=$this->postJson('/admin-api/jobs',$complete)->assertOk()->assertJsonPath('job.status','active')->json('job');
        $this->assertNotNull($published['published_at']);
        $this->getJson('/admin-api/jobs/'.$published['id'].'/editor')->assertOk()->assertJsonPath('job.title','Published from admin');
        DB::table('employers')->where('id',$this->employer)->update(['status'=>'pending']);
        $this->postJson('/admin-api/jobs',$complete)->assertUnprocessable();

        $this->assertDatabaseHas('audit_logs',['action'=>'admin.job_saved','subject_id'=>$saved['id']]);
    }
    public function test_new_registration_badge_and_list_are_unread_records_only(): void
    {
        $item=collect($this->getJson('/admin-api/review-notifications')->assertJsonPath('counts.candidates',1)->json('items'))->firstWhere('kind','candidates');
        $this->getJson('/admin-api/candidates?registrations=unread')->assertOk()->assertJsonPath('total',1);
        $this->postJson('/admin-api/review-notifications/read',['items'=>[$item]])->assertOk()->assertJsonPath('counts.candidates',0);
        $this->getJson('/admin-api/candidates?registrations=unread')->assertJsonPath('total',0);
    }
    public function test_every_admin_read_api_loads_saved_records(): void
    {
        DB::table('user_roles')->insert(['user_id'=>$this->admin->id,'role_id'=>DB::table('roles')->where('key','superadmin')->value('id')]);
        foreach(['/admin-api/dashboard','/admin-api/candidates','/admin-api/training-centers','/admin-api/batches','/admin-api/batch-stats','/admin-api/employers','/admin-api/employers/stats','/admin-api/jobs','/admin-api/jobs/editor','/admin-api/employment?type=matching','/admin-api/employment?type=interviews','/admin-api/employment?type=joining','/admin-api/employment?type=retention','/admin-api/employment?type=crm','/admin-api/reports','/admin-api/authentication','/admin-api/master-data','/admin-api/hiring-settings','/admin-api/communication','/admin-api/enquiries','/public-api/hero-slides','/admin-api/data-management','/admin-api/candidate-notifications','/admin-api/backend-members','/admin-api/backend-members/stats','/admin-api/review-notifications'] as $url) {
            $response=$this->getJson($url);$this->assertSame(200,$response->status(),$url.' '.$response->json('message'));
        }
    }
    public function test_pipeline_counts_students_once_but_action_queue_counts_each_pending_record(): void
    {
        $other=DB::table('job_posts')->insertGetId(['employer_id'=>$this->employer,'title'=>'Second role','status'=>'active','created_at'=>now(),'updated_at'=>now()]);
        $second=DB::table('applications')->insertGetId(['candidate_id'=>$this->candidate,'job_post_id'=>$other,'status'=>'interested','created_at'=>now(),'updated_at'=>now()]);
        foreach([$this->application,$second] as $application) DB::table('placement_outcomes')->insert(['application_id'=>$application,'status'=>'joining_pending','created_at'=>now(),'updated_at'=>now()]);
        $response=$this->getJson('/admin-api/dashboard')->assertOk()->assertJsonPath('actions.joining',2);
        $this->assertSame(1,collect($response->json('pipeline'))->firstWhere('name','Selected / pending joining')['value']);
        $this->getJson('/admin-api/employment?type=joining&queue=pending')->assertJsonPath('pagination.total',2);
    }
}
