<?php
namespace Tests\Feature;
use App\Models\{Candidate,User};
use App\Services\{WhatsAppCloud,WhatsAppTemplateCatalog};
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB,Queue};
use Illuminate\Support\Str;
use Tests\TestCase;
class EmployerShortlistEventTest extends TestCase {
    use RefreshDatabase;
    private int $job;
    private Candidate $candidate;
    protected function setUp(): void {
        parent::setUp(); Queue::fake(); $this->seed(PlatformRolesSeeder::class);
        app(\App\Services\CommunicationSettings::class)->save('authentication',['registration_enabled'=>false]);
        $this->postJson('/auth/register/employer',['account_name'=>'Owner','name'=>'Acme','legal_name'=>'Acme Ltd','email'=>'owner@example.com','phone'=>'9876543210','password'=>'SecurePass123','password_confirmation'=>'SecurePass123','terms_accepted'=>true,'privacy_accepted'=>true])->assertCreated();
        DB::table('employers')->update(['status'=>'verified']);
        $this->postJson('/employer-api/jobs',['title'=>'Operator','department'=>'Production','industry'=>'Manufacturing','job_type'=>'Full-Time','workplace_type'=>'On-site','state'=>'Rajasthan','district'=>'Jaipur','location'=>'Office','openings'=>5,'description'=>'Operate machines','responsibilities'=>'Safety checks','skills'=>'Machine operation','education'=>'ITI','experience'=>'Fresher','salary_type'=>'Fixed','salary_min'=>15000,'salary_max'=>20000,'status'=>'draft'])->assertOk();
        $this->job=DB::table('job_posts')->value('id');
        $this->candidate=Candidate::forceCreate(['candidate_code'=>'EXO-TEST','first_name'=>'Asha','last_name'=>'Rao','whatsapp'=>'9876543222','gender'=>'Female','age'=>24,'qualification'=>'ITI','state'=>'Rajasthan','district'=>'Jaipur','current_location'=>'Jaipur','permanent_location'=>'Jaipur','preferred_locations'=>['Jaipur'],'relocation_preference'=>'No','expected_monthly_salary'=>15000,'preferred_industry'=>'Manufacturing','languages'=>['Hindi'],'skills'=>'Machine operation','experience_type'=>'Fresher','availability'=>'Yes','training_status'=>'Not enrolled','whatsapp_consent'=>true,'profile_status'=>'active','terms_accepted_at'=>now(),'privacy_accepted_at'=>now()]);
        DB::table('job_candidate_profiles')->insert(['job_post_id'=>$this->job,'candidate_id'=>$this->candidate->id,'shortlisted_at'=>now()]);
        $this->mock(WhatsAppCloud::class,function($mock){$mock->shouldReceive('missing')->andReturn([]);$mock->shouldReceive('accountId')->andReturn('123');$mock->shouldReceive('recipient')->andReturnUsing(fn($number)=>strlen($number)>10?$number:'91'.$number);});
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['review_status'=>'approved','meta_status'=>'APPROVED','account_id'=>'123']);
    }
    private function url(): string {return '/employer-api/jobs/'.$this->job.'/shortlist-events';}
    private function payload(): array {return ['request_id'=>(string)Str::uuid(),'event_date'=>now('Asia/Kolkata')->addDays(2)->toDateString(),'event_time'=>'10:00','mode'=>'On-site','location'=>'Jaipur office','send_whatsapp'=>true,'candidate_ids'=>[$this->candidate->id]];}
    public function test_create_queues_once_and_report_uses_real_receipt_state(): void {
        $payload=$this->payload();$id=$this->postJson($this->url(),$payload)->assertCreated()->assertJsonPath('queued',1)->json('event_id');
        $this->postJson($this->url(),$payload)->assertOk();$this->assertDatabaseCount('whatsapp_messages',1);
        $this->postJson($this->url(),$this->payload())->assertUnprocessable();
        DB::table('whatsapp_messages')->update(['status'=>'read','status_timestamp'=>now()->timestamp]);
        $this->getJson($this->url())->assertOk()->assertJsonPath('data.0.counts.read',1);
        $this->getJson($this->url().'/'.$id)->assertOk()->assertJsonPath('recipients.data.0.status','read')->assertJsonMissingPath('recipients.data.0.whatsapp')->assertJsonMissingPath('recipients.data.0.recipient');
    }
    public function test_today_past_dates_and_non_shortlisted_candidates_are_rejected(): void {
        $data=$this->payload();$data['event_date']=now('Asia/Kolkata')->toDateString();$this->postJson($this->url(),$data)->assertUnprocessable();
        $data['event_date']=now('Asia/Kolkata')->subDay()->toDateString();$this->postJson($this->url(),$data)->assertUnprocessable();
        DB::table('job_candidate_profiles')->update(['shortlisted_at'=>null]);$this->postJson($this->url(),$this->payload())->assertUnprocessable();$this->assertDatabaseCount('whatsapp_messages',0);
    }
    public function test_missing_consent_and_opt_out_are_skipped(): void {
        $this->candidate->update(['whatsapp_consent'=>false]);$this->postJson($this->url(),$this->payload())->assertCreated()->assertJsonPath('skipped',1)->assertJsonPath('queued',0);
        DB::table('interviews')->update(['status'=>'cancelled']);
        $this->candidate->update(['whatsapp_consent'=>true]);DB::table('whatsapp_opt_outs')->insert(['recipient'=>'91'.$this->candidate->whatsapp,'created_at'=>now(),'updated_at'=>now()]);
        $this->postJson($this->url(),$this->payload())->assertCreated()->assertJsonPath('skipped',1);$this->assertDatabaseCount('whatsapp_messages',0);
    }
    public function test_unapproved_template_cannot_send(): void {
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['review_status'=>'pending']);
        $this->getJson($this->url().'/context')->assertOk()->assertJsonPath('template.ready',false);
        $this->postJson($this->url(),$this->payload())->assertUnprocessable();$this->assertDatabaseCount('whatsapp_messages',0);
    }
    public function test_worker_rechecks_shortlist_and_consent_before_sending(): void {
        $this->postJson($this->url(),$this->payload())->assertCreated();
        $id=DB::table('whatsapp_messages')->value('id');
        DB::table('interviews')->update(['status'=>'cancelled']);
        (new \App\Jobs\SendWhatsAppMessage($id))->handle(app(WhatsAppCloud::class));
        $this->assertDatabaseHas('whatsapp_messages',['id'=>$id,'status'=>'skipped','error_code'=>'EVENT_CHANGED']);
    }
    public function test_worker_pacing_defers_without_submitting_and_receipts_record_actual_times(): void {
        $event=$this->postJson($this->url(),$this->payload())->assertCreated()->json('event_id');
        $id=DB::table('whatsapp_messages')->value('id');
        \Illuminate\Support\Facades\Cache::put('whatsapp:shortlist-event:send:123',true,10);
        (new \App\Jobs\SendWhatsAppMessage($id))->handle(app(WhatsAppCloud::class));
        $this->assertDatabaseHas('whatsapp_messages',['id'=>$id,'status'=>'queued']);
        DB::table('whatsapp_messages')->where('id',$id)->update(['provider_message_id'=>'test-event-message','status'=>'accepted']);
        $timestamp=now()->timestamp;
        foreach (['sent','delivered','read'] as $offset=>$status) {
            DB::table('whatsapp_receipts')->updateOrInsert(['provider_message_id'=>'test-event-message'],['status'=>$status,'status_timestamp'=>$timestamp+$offset,'created_at'=>now(),'updated_at'=>now()]);
            app(\App\Http\Controllers\WhatsAppWebhookController::class)->reconcile('test-event-message');
        }
        $this->getJson($this->url().'/'.$event)->assertOk()->assertJsonPath('recipients.data.0.status','read');
        $row=DB::table('employer_shortlist_event_recipients')->first();
        $this->assertNotNull($row->sent_at);$this->assertNotNull($row->delivered_at);$this->assertNotNull($row->read_at);
    }
    public function test_other_users_cannot_create_or_read_events(): void {
        $event=$this->postJson($this->url(),$this->payload())->assertCreated()->json('event_id');$this->actingAs(User::factory()->create());
        $this->getJson($this->url())->assertForbidden();$this->getJson($this->url().'/'.$event)->assertForbidden();$this->postJson($this->url(),$this->payload())->assertForbidden();
    }
    public function test_scheduling_creates_real_interview_without_faking_candidate_application_or_whatsapp(): void {
        $payload=$this->payload();$payload['send_whatsapp']=false;
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['review_status'=>'pending']);
        $this->postJson($this->url(),$payload)->assertCreated()->assertJsonPath('queued',0);
        $this->assertDatabaseHas('applications',['candidate_id'=>$this->candidate->id,'status'=>'employer_invited','submitted_at'=>null]);
        $this->assertDatabaseCount('interviews',1);$this->assertDatabaseCount('whatsapp_messages',0);
        $this->actingAs($this->candidate,'candidate')->getJson('/candidate-api/employment')->assertOk()->assertJsonCount(1,'interviews');
    }
    public function test_portal_response_updates_employer_counts_and_foreign_candidate_cannot_respond(): void {
        $this->postJson($this->url(),$this->payload())->assertCreated();
        $id=DB::table('interviews')->value('id');$owner=User::first();
        $this->actingAs($this->candidate,'candidate')->postJson('/candidate-api/employment/respond',['kind'=>'attendance','id'=>$id,'status'=>'confirmed'])->assertOk();
        $this->actingAs($owner,'web')->getJson($this->url())->assertOk()->assertJsonPath('data.0.responses.confirmed',1);
        $this->assertDatabaseHas('interviews',['id'=>$id,'attendance_source'=>'portal','attendance_response'=>'confirmed']);
        $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('interviews.0.attendance_response','confirmed');
    }
    public function test_whatsapp_response_is_message_scoped_and_never_overwrites_portal_response(): void {
        $this->postJson($this->url(),$this->payload())->assertCreated();
        $message=DB::table('whatsapp_messages')->first();$service=app(\App\Services\InterviewAttendance::class);
        DB::table('whatsapp_messages')->where('id',$message->id)->update(['provider_message_id'=>'provider-interview','status'=>'delivered']);
        $sender='91'.$this->candidate->whatsapp;$stamp=now()->timestamp;
        $this->assertSame('needs_review',$service->whatsapp('meta','123',$sender,null,'','Yes',$stamp));
        $this->assertSame('needs_review',$service->whatsapp('meta','123','919999999999',null,'exowork:interview:'.$message->id.':yes','Yes',$stamp));
        $this->assertSame('interview_accepted',$service->whatsapp('meta','123',$sender,'provider-interview','exowork:interview:'.$message->id.':yes','Yes',$stamp));
        $id=DB::table('interviews')->value('id');$this->assertDatabaseHas('interviews',['id'=>$id,'attendance_response'=>'confirmed','attendance_source'=>'whatsapp']);
        $service->respond($this->candidate->id,$id,'cannot_attend','portal');
        $this->assertSame('needs_review',$service->whatsapp('meta','123',$sender,null,'exowork:interview:'.$message->id.':yes','Yes',$stamp));
        $this->assertDatabaseHas('interviews',['id'=>$id,'attendance_response'=>'cannot_attend']);
    }
    public function test_selection_requires_accepted_completed_interview_and_preserves_joined_outcome(): void {
        $this->postJson($this->url(),$this->payload())->assertCreated();$id=DB::table('interviews')->value('id');
        $payload=['interview_ids'=>[$id],'expected_joining_on'=>now('Asia/Kolkata')->addDays(4)->toDateString()];
        $this->postJson('/employer-api/interviews/select',$payload)->assertUnprocessable();
        DB::table('interviews')->where('id',$id)->update(['attendance_response'=>'confirmed','scheduled_at'=>now()->subHour()]);
        $this->postJson('/employer-api/interviews/select',$payload)->assertOk();
        $this->assertDatabaseHas('placement_outcomes',['status'=>'selected','joined_on'=>null,'expected_joining_on'=>$payload['expected_joining_on']]);
        $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('placements.0.status','selected');
        DB::table('placement_outcomes')->update(['status'=>'joined','joined_on'=>now()->toDateString()]);
        $this->postJson('/employer-api/interviews/select',$payload)->assertOk();$this->assertDatabaseHas('placement_outcomes',['status'=>'joined']);
        $this->actingAs(User::factory()->create())->postJson('/employer-api/interviews/select',$payload)->assertForbidden();
    }

    public function test_gupshup_attendance_button_webhooks_are_authenticated_and_idempotent(): void {
        config(['whatsapp.provider'=>'gupshup','whatsapp.gupshup_app_name'=>'TestApp','whatsapp.gupshup_webhook_secret'=>str_repeat('s',40)]);
        $this->postJson($this->url(),$this->payload())->assertCreated();$message=DB::table('whatsapp_messages')->first();
        DB::table('whatsapp_messages')->where('id',$message->id)->update(['status'=>'delivered','provider_message_id'=>'gupshup-outbound']);
        $event=['app'=>'TestApp','version'=>2,'timestamp'=>now()->timestamp*1000,'type'=>'message','payload'=>['id'=>'attendance-reply','source'=>'91'.$this->candidate->whatsapp,'type'=>'quick_reply','payload'=>['text'=>'Yes, I can attend','postbackText'=>'exowork:interview:'.$message->id.':yes']]];
        $this->postJson('/api/webhooks/gupshup',$event)->assertForbidden();
        $this->postJson('/api/webhooks/gupshup',$event,['X-Exowork-Webhook-Token'=>str_repeat('s',40)])->assertOk();
        $this->postJson('/api/webhooks/gupshup',$event,['X-Exowork-Webhook-Token'=>str_repeat('s',40)])->assertOk();
        $this->assertDatabaseHas('interviews',['attendance_response'=>'confirmed']);$this->assertDatabaseCount('whatsapp_inbound_messages',1);
    }
    public function test_meta_attendance_button_webhooks_require_signature_and_update_specific_interview(): void {
        config(['whatsapp.provider'=>'meta','whatsapp.business_account_id'=>'123','whatsapp.phone_number_id'=>'456','whatsapp.app_secret'=>'webhook-secret']);
        $this->postJson($this->url(),$this->payload())->assertCreated();$message=DB::table('whatsapp_messages')->first();
        DB::table('whatsapp_messages')->where('id',$message->id)->update(['status'=>'delivered','provider_message_id'=>'meta-outbound']);
        $body=json_encode(['object'=>'whatsapp_business_account','entry'=>[['id'=>'123','changes'=>[['field'=>'messages','value'=>['metadata'=>['phone_number_id'=>'456'],'messages'=>[['id'=>'meta-reply','from'=>'91'.$this->candidate->whatsapp,'timestamp'=>(string)now()->timestamp,'context'=>['id'=>'meta-outbound'],'button'=>['text'=>'Cannot attend','payload'=>'exowork:interview:'.$message->id.':no']]]]]]]]],JSON_UNESCAPED_SLASHES);
        $this->call('POST','/api/webhooks/whatsapp',[],[],[],['CONTENT_TYPE'=>'application/json','HTTP_X_HUB_SIGNATURE_256'=>'sha256='.hash_hmac('sha256',$body,'webhook-secret')],$body)->assertOk();
        $this->assertDatabaseHas('interviews',['attendance_response'=>'cannot_attend','attendance_source'=>'whatsapp']);
    }

    public function test_worker_sends_current_invitation_once_and_skips_a_rescheduled_invitation(): void {
        $this->postJson($this->url(),$this->payload())->assertCreated();$message=DB::table('whatsapp_messages')->first();
        $cloud=app(WhatsAppCloud::class);$spec=WhatsAppTemplateCatalog::get('interview_invitation');
        $cloud->shouldReceive('templates')->once()->andReturn([[...$spec,'parameter_count'=>6]]);
        $cloud->shouldReceive('send')->once()->andReturn(new \Illuminate\Http\Client\Response(new \GuzzleHttp\Psr7\Response(200,[],json_encode(['messages'=>[['id'=>'accepted-invitation']]]))));
        \Illuminate\Support\Facades\Cache::forget('whatsapp:shortlist-event:send:123');
        (new \App\Jobs\SendWhatsAppMessage($message->id))->handle($cloud);
        (new \App\Jobs\SendWhatsAppMessage($message->id))->handle($cloud);
        $this->assertDatabaseHas('whatsapp_messages',['id'=>$message->id,'status'=>'accepted']);
        DB::table('whatsapp_messages')->where('id',$message->id)->update(['status'=>'queued','available_at'=>now(),'provider_message_id'=>null]);
        DB::table('interviews')->update(['scheduled_at'=>now()->addDays(4)]);
        (new \App\Jobs\SendWhatsAppMessage($message->id))->handle($cloud);
        $this->assertDatabaseHas('whatsapp_messages',['id'=>$message->id,'status'=>'skipped','error_code'=>'EVENT_CHANGED']);
    }

    public function test_preenabled_template_automatically_becomes_ready_after_exact_provider_approval(): void {
        $spec=WhatsAppTemplateCatalog::get('interview_invitation');
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['meta_status'=>'PENDING','review_status'=>'approved']);
        app(WhatsAppCloud::class)->shouldReceive('manageTemplates')->once()->andReturn([['id'=>'approved-template','name'=>$spec['name'],'language'=>$spec['language'],'category'=>$spec['category'],'status'=>'APPROVED','components'=>[['type'=>'BODY','text'=>$spec['body']],['type'=>'BUTTONS','buttons'=>$spec['buttons']]]]]);
        $this->getJson($this->url().'/context')->assertOk()->assertJsonPath('template.ready',true)->assertJsonPath('template.key','interview_invitation');
        $this->assertDatabaseHas('whatsapp_templates',['system_key'=>'interview_invitation','review_status'=>'approved','meta_status'=>'APPROVED']);
    }
    public function test_auto_approval_never_enables_changed_content_or_admin_disabled_template(): void {
        $spec=WhatsAppTemplateCatalog::get('interview_invitation');
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['meta_status'=>'PENDING','review_status'=>'approved']);
        app(WhatsAppCloud::class)->shouldReceive('manageTemplates')->once()->andReturn([['id'=>'changed-template','name'=>$spec['name'],'language'=>$spec['language'],'category'=>$spec['category'],'status'=>'APPROVED','components'=>[['type'=>'BODY','text'=>'Changed content'],['type'=>'BUTTONS','buttons'=>$spec['buttons']]]]]);
        $this->getJson($this->url().'/context')->assertOk()->assertJsonPath('template.ready',false);
        $this->assertDatabaseHas('whatsapp_templates',['system_key'=>'interview_invitation','review_status'=>'pending','meta_status'=>'CONTENT_MISMATCH']);
        DB::table('whatsapp_templates')->where('system_key','interview_invitation')->update(['review_status'=>'rejected']);
        $this->getJson($this->url().'/context')->assertOk()->assertJsonPath('template.ready',false);
    }

}
