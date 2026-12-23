<?php
namespace Tests\Feature;
use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\{DB,Hash,Mail,Storage};
use Tests\TestCase;
class EmployerWorkspaceTest extends TestCase {
 use RefreshDatabase;
 protected function setUp(): void { parent::setUp(); app(\App\Services\CommunicationSettings::class)->save('authentication', ['registration_enabled' => false]); }

 private function payload(): array {return ['account_name'=>'Asha Rao','name'=>'Acme','legal_name'=>'Acme Industries Ltd','industry'=>'Manufacturing','website'=>'https://example.com','description'=>'Manufacturing components.','gstin'=>'27ABCDE1234F1Z5','state'=>'Maharashtra','district'=>'Pune','address'=>'Factory Road 12','pincode'=>'411001','contact_name'=>'Asha Rao','contact_designation'=>'HR Manager','contact_phone'=>'9876543210 ext 12','contact_department'=>'Human Resources','email'=>'owner@example.com','phone'=>'9876543210','password'=>'SecurePass123','password_confirmation'=>'SecurePass123','terms_accepted'=>true,'privacy_accepted'=>true,'document'=>UploadedFile::fake()->create('gst-proof.pdf',50,'application/pdf')];}
 private function register(): void {$this->seed(PlatformRolesSeeder::class);Storage::fake('local');$this->post('/auth/register/employer',$this->payload(),['Accept'=>'application/json'])->assertCreated();}
 private function job(): array{return ['title'=>'Machine Operator','department'=>'Production','industry'=>'Manufacturing','job_type'=>'Full-Time','workplace_type'=>'On-site','state'=>'Maharashtra','district'=>'Pune','location'=>'Factory Road 12','openings'=>5,'description'=>'Operate machines.','responsibilities'=>'Safety and quality checks.','skills'=>'Machine operation','education'=>'ITI','experience'=>'Fresher','salary_type'=>'Fixed','salary_min'=>15000,'salary_max'=>20000,'benefits'=>'PF, ESIC','screening_questions'=>'When can you start?','application_deadline'=>now()->addDays(30)->toDateString(),'status'=>'draft'];}
 public function test_verification_can_be_saved_independently_on_an_incomplete_profile(): void
 {
  $this->register();
  DB::table('employers')->update(['description'=>'','address'=>'','status'=>'rejected','review_remarks'=>'Replace proof']);
  $url = '/employer-api/profile';
  $this->postJson($url, ['section'=>'verification','gstin'=>'bad'])->assertJsonValidationErrors('gstin');
  $this->postJson($url, ['section'=>'verification','document'=>UploadedFile::fake()->create('bad.exe')])
      ->assertJsonValidationErrors('document');
  $this->postJson($url, ['section'=>'verification','name'=>'Ignore','document'=>UploadedFile::fake()->create('new.pdf',10,'application/pdf')])
      ->assertOk()->assertJsonPath('employer.status','pending')->assertJsonPath('employer.review_remarks',null)
      ->assertJsonPath('employer.document_name','new.pdf')->assertJsonPath('employer.name','Acme')
      ->assertJsonPath('employer.gstin','27ABCDE1234F1Z5');
  $this->postJson($url, ['section'=>'address','state'=>'Pune'])->assertJsonValidationErrors(['address','pincode','district']);
  $this->postJson($url, ['section'=>'contact','contact_name'=>'Updated','gstin'=>null])
      ->assertOk()->assertJsonPath('employer.contact_name','Updated')->assertJsonPath('employer.gstin','27ABCDE1234F1Z5');
 }
 public function test_company_photo_replacement_preserves_approval_and_jobs(): void
 {
  $this->register();
  DB::table('employers')->update(['status'=>'verified']);
  $this->postJson('/employer-api/jobs', [...$this->job(), 'status'=>'active'])->assertOk();
  $endpoint = '/employer-api/profile/photo';
  $url = null;
  foreach ([12, 24] as $size) {
   $photo = UploadedFile::fake()->image('logo.png', $size, $size);
   $next = $this->postJson($endpoint, compact('photo'))->assertOk()->json('employer.photo_url');
   $this->assertNotSame($url, $next);
   $url = $next;
   $this->assertSame($photo->get(), $this->get($url)->assertOk()->streamedContent());
  }
  $this->postJson($endpoint, ['photo'=>UploadedFile::fake()->create('bad.pdf')])->assertUnprocessable();
  $this->getJson('/employer-api/identity')->assertJsonPath('employer.photo_url', $url)->assertJsonPath('employer.status', 'verified');
  $this->assertDatabaseHas('job_posts', ['status'=>'active']);
  $this->postJson('/auth/logout')->assertOk();
  $this->getJson($url)->assertUnauthorized();
 }
 public function test_open_job_can_be_shared_and_public_details_follow_the_signed_in_role(): void
 {
  $this->register();
  DB::table('employers')->update(['status'=>'verified']);
  $this->postJson('/employer-api/jobs', [...$this->job(), 'status'=>'active'])->assertOk();
  $id = DB::table('job_posts')->value('id');
  $recipients = ['one@example.test', 'two@example.test', 'three@example.test'];
  $this->getJson("/public-api/jobs/$id")->assertOk()->assertJsonPath('viewer', 'other')
      ->assertJsonMissingPath('job.screening_questions');
  $this->postJson("/candidate-api/jobs/$id/apply", ['answers'=>[]])->assertUnauthorized();
  $this->postJson("/employer-api/jobs/$id/share", ['emails'=>['invalid']])
      ->assertUnprocessable()->assertJsonValidationErrors('emails.0');
  $this->postJson("/employer-api/jobs/$id/share", ['emails'=>$recipients])->assertNoContent();

  $messages = Mail::mailer('array')->getSymfonyTransport()->messages();
  $message = $messages->last()->getOriginalMessage();
  $this->assertSame($recipients, array_map(fn ($address) => $address->getAddress(), $message->getBcc()));
  $this->assertSame([], $message->getTo());
  $this->assertStringContainsString(route('jobs.public', ['id'=>$id]), $message->getTextBody());
  $this->assertStringContainsString('Operate machines.', $message->getTextBody());
  $this->assertStringContainsString('Asha Rao shared a job with you.', $message->getHtmlBody());
  $this->assertStringContainsString('View job and apply', $message->getHtmlBody());
  $this->assertStringContainsString('src="cid:', $message->getHtmlBody());
  $this->assertStringContainsString(route('jobs.public', ['id'=>$id]), $message->getHtmlBody());

  config(['mail.default'=>'log']);
  $this->postJson("/employer-api/jobs/$id/share", ['emails'=>$recipients])->assertServiceUnavailable();
  config(['mail.default'=>'array']);

  $this->postJson('/auth/logout')->assertOk();
  $this->get("/jobs/$id")->assertOk()->assertViewIs('app');
  $this->getJson("/public-api/jobs/$id")->assertOk()->assertJsonPath('viewer', 'guest')
      ->assertJsonPath('job.title', 'Machine Operator')->assertJsonMissingPath('job.employer_id');
  $this->postJson("/candidate-api/jobs/$id/share", ['emails'=>$recipients])->assertUnauthorized();

  $candidate = $this->eligibleCandidate();
  $candidate->first_name = 'Neha';
  $this->actingAs($candidate, 'candidate');
  $this->getJson("/public-api/jobs/$id")->assertOk()->assertJsonPath('viewer', 'candidate')
      ->assertJsonPath('job.applied', false)->assertJsonPath('job.screening_questions.0.question', 'When can you start?');
  $this->postJson("/candidate-api/jobs/$id/share", ['emails'=>[...$recipients, 'four@example.test']])
      ->assertUnprocessable()->assertJsonValidationErrors('emails');
  $this->postJson("/candidate-api/jobs/$id/share", ['emails'=>$recipients])->assertNoContent();
  $shared = Mail::mailer('array')->getSymfonyTransport()->messages()->last()->getOriginalMessage();
  $this->assertStringContainsString('Neha Rao shared a job with you.', $shared->getHtmlBody());
  $this->assertStringContainsString('Neha Rao shared a job with you.', $shared->getTextBody());
  $this->postJson("/candidate-api/jobs/$id/apply", ['answers'=>['Next week']])->assertCreated();
  $this->getJson("/public-api/jobs/$id")->assertJsonPath('job.applied', true);

  DB::table('job_posts')->where('id', $id)->update(['status'=>'paused']);
  $this->getJson("/public-api/jobs/$id")->assertNotFound();
  $this->postJson("/candidate-api/jobs/$id/share", ['emails'=>$recipients])->assertNotFound();
 }

 public function test_job_terms_follow_type_and_survive_editing_and_public_preview(): void
 {
  $this->register();
  DB::table('employers')->update(['status'=>'verified']);
  $job = [...$this->job(), 'status'=>'active', 'night_shift'=>true, 'experience'=>'Experienced',
    'workplace_type'=>'Field Job', 'salary_type'=>'Fixed + incentive', 'requirements'=>['languages'=>'Hindi, English','age_min'=>20,'age_max'=>40],
    'description_format'=>json_encode([['insert'=>"Operate machines.\n",'attributes'=>['italic'=>true]]])];
  $this->postJson('/employer-api/jobs',$job)->assertJsonValidationErrors(['experience_years','average_incentive']);
  $job = [...$job,'experience_years'=>2.5,'average_incentive'=>3000];
  $this->postJson('/employer-api/jobs',$job)->assertOk()->assertJsonPath('jobs.0.requirements.languages','Hindi, English')
      ->assertJsonPath('jobs.0.salary_max',null)->assertJsonPath('jobs.0.average_incentive',3000);
  $id = DB::table('job_posts')->value('id');
  $this->getJson("/public-api/jobs/$id")->assertOk()->assertJsonPath('job.description_format',$job['description_format'])
      ->assertJsonPath('job.average_incentive',3000);
  $url="/employer-api/jobs/$id";
  $this->putJson($url,[...$job,'job_type'=>'Internship'])->assertJsonValidationErrors('internship_months');
  $this->putJson($url,[...$job,'job_type'=>'Internship','internship_months'=>6,'experience'=>'Fresher'])
      ->assertOk()->assertJsonPath('jobs.0.salary_type','Stipend')->assertJsonPath('jobs.0.experience_years',null)
      ->assertJsonPath('jobs.0.internship_months',6)->assertJsonPath('jobs.0.average_incentive',null);
  $this->putJson($url,[...$job,'salary_type'=>'Hourly','salary_min'=>250,'salary_max'=>150])->assertJsonValidationErrors('salary_max');
  $this->putJson($url,[...$job,'salary_type'=>'Incentive-based'])->assertOk()->assertJsonPath('jobs.0.salary_min',null);
  $this->putJson($url,[...$job,'salary_type'=>'Negotiable'])->assertOk()->assertJsonPath('jobs.0.salary_min',null)
      ->assertJsonPath('jobs.0.salary_max',null)->assertJsonPath('jobs.0.average_incentive',null);
 }

 public function test_additional_hiring_locations_and_separate_benefits_survive_draft_and_publish(): void
 {
  $this->register();
  DB::table('employers')->update(['status'=>'verified']);
  $pune = ['state'=>'Maharashtra', 'district'=>'Pune', 'location'=>'Factory Road 12'];
  $jaipur = ['state'=>'Rajasthan', 'district'=>'Jaipur', 'location'=>'Industrial Area 6'];
  $draft = [
      ...$this->job(), 'district'=>'Mumbai', 'location'=>'Central office',
      'hiring_locations'=>[$pune, ['state'=>'Rajasthan', 'district'=>null, 'location'=>null]],
      'benefits'=>'PF, Free food',
  ];
  $this->postJson('/employer-api/jobs', $draft)->assertOk()
      ->assertJsonPath('jobs.0.hiring_locations.0', $pune)
      ->assertJsonPath('jobs.0.benefits', 'PF, Free food');
  $id = DB::table('job_posts')->value('id');
  $this->putJson("/employer-api/jobs/$id", [...$draft, 'status'=>'active'])
      ->assertUnprocessable()->assertJsonValidationErrors(['hiring_locations.1.district', 'hiring_locations.1.location']);

  $published = [...$draft, 'status'=>'active', 'hiring_locations'=>[$pune, $jaipur], 'benefits'=>'PF, Free accommodation'];
  $this->putJson("/employer-api/jobs/$id", $published)->assertOk()
      ->assertJsonPath('jobs.0.hiring_locations', [$pune, $jaipur]);
  $this->getJson("/public-api/jobs/$id")->assertOk()
      ->assertJsonPath('job.hiring_locations', [$pune, $jaipur])
      ->assertJsonPath('job.benefits', 'PF, Free accommodation');
  foreach (['jaipur', 'rajasthan', 'industrial area 6', 'central office'] as $place) {
      $this->getJson('/public-api/jobs?'.http_build_query(['q' => 'Machine', 'location' => $place]))
          ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $id);
  }
  $this->getJson('/public-api/jobs?location=unrelated')->assertOk()->assertJsonCount(0, 'data');

  $candidate = $this->eligibleCandidate();
  $this->assertTrue(app(\App\Services\JobEligibility::class)->matches(DB::table('job_posts')->find($id), $candidate));
  $this->putJson("/employer-api/jobs/$id", [...$published, 'hiring_locations'=>[$jaipur]])->assertOk();
  $this->assertFalse(app(\App\Services\JobEligibility::class)->matches(DB::table('job_posts')->find($id), $candidate));
  $this->putJson("/employer-api/jobs/$id", [...$published, 'hiring_locations'=>[]])->assertOk()
      ->assertJsonCount(0, 'jobs.0.hiring_locations');
 }

 public function test_screening_questions_and_application_answers_are_validated_and_preserved(): void {
  $this->register();DB::table('employers')->update(['status'=>'verified']);
  $job=$this->job();$job['status']='active';$job['screening_questions']=[['question'=>'Can you work shifts?','required'=>true,'type'=>'yes_no'],['question'=>'Years of experience?','required'=>false,'type'=>'number']];
  $this->postJson('/employer-api/jobs',$job)->assertOk()->assertJsonPath('jobs.0.screening_questions.0.required',true);
  $id=DB::table('job_posts')->value('id');$candidate=$this->eligibleCandidate();$this->actingAs($candidate,'candidate');
  $this->getJson('/candidate-api/opportunities')->assertOk()
      ->assertJsonPath('jobs.0.employer_initial', 'A')->assertJsonMissingPath('jobs.0.employer_name')
      ->assertJsonPath('jobs.0.screening_questions.0.question','Can you work shifts?');
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>['','']])->assertUnprocessable()->assertJsonValidationErrors('answers.0');
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>['Maybe','']])->assertUnprocessable()->assertJsonValidationErrors('answers.0');
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>['No','']])->assertCreated();
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>['Yes','1']])->assertOk();$this->assertDatabaseCount('applications',1);
  $saved=json_decode(DB::table('applications')->value('screening_answers'),true);$this->assertSame('No',$saved[0]['answer']);$this->assertSame('Can you work shifts?',$saved[0]['question']);
  $this->getJson('/candidate-api/opportunities')->assertJsonPath('jobs.0.applied',true);
  DB::table('job_posts')->update(['status'=>'closed']);$this->postJson("/candidate-api/jobs/$id/apply",['answers'=>['Yes']])->assertNotFound();
 }
 public function test_screening_builder_rejects_invalid_questions(): void {
  $this->register();$job=$this->job();$job['screening_questions']=[['question'=>'','required'=>true,'type'=>'unknown']];
  $this->postJson('/employer-api/jobs',$job)->assertUnprocessable()->assertJsonValidationErrors(['screening_questions.0.question','screening_questions.0.type']);
 }
 public function test_application_resume_upload_and_profile_snapshot(): void {
  $this->register();DB::table('employers')->update(['status'=>'verified']);
  $job=$this->job();$job['status']='active';$job['screening_questions']=[];
  $this->postJson('/employer-api/jobs',$job)->assertOk();$id=DB::table('job_posts')->value('id');
  $candidate=$this->eligibleCandidate();$this->actingAs($candidate,'candidate');
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>[],'resume_source'=>'profile'])->assertUnprocessable()->assertJsonValidationErrors('resume_source');
  $this->postJson("/candidate-api/jobs/$id/apply",['answers'=>[],'resume_source'=>'upload'])->assertUnprocessable()->assertJsonValidationErrors('resume');
  $this->post("/candidate-api/jobs/$id/apply",['answers'=>'[]','resume_source'=>'upload','resume'=>UploadedFile::fake()->create('latest.pdf',30,'application/pdf')],['Accept'=>'application/json'])->assertCreated();
  $application=DB::table('applications')->first();$this->assertSame('upload',$application->resume_source);$this->assertSame('latest.pdf',$application->resume_name);Storage::assertExists($application->resume_path);
  $this->assertNull($candidate->fresh()->resume_path);
  Storage::put('candidate-documents/resume/profile.pdf','original resume');$candidate->update(['resume_path'=>'candidate-documents/resume/profile.pdf']);
  $this->getJson('/candidate-api/opportunities')->assertJsonPath('profile_resume','profile.pdf');
  $this->postJson('/employer-api/jobs',$job)->assertOk();$next=DB::table('job_posts')->max('id');
  $this->postJson("/candidate-api/jobs/$next/apply",['answers'=>[],'resume_source'=>'profile'])->assertCreated();
  $snapshot=DB::table('applications')->where('job_post_id',$next)->first();$this->assertNotSame($candidate->resume_path,$snapshot->resume_path);
  Storage::put($candidate->resume_path,'updated resume');$this->assertSame('original resume',Storage::get($snapshot->resume_path));
 }
 public function test_registration_emails_contact_without_a_configured_admin(): void {
  Mail::fake();
  config(['mail.admin_notification_email'=>'']);
  $this->register();
  $id = DB::table('employers')->value('id');
  Mail::assertSent(\App\Mail\AdminEventMail::class, function ($mail) use ($id) {
   $mail->assertHasTo('contact@exowork.in')->assertSeeInHtml('Acme')
        ->assertSeeInHtml('owner@example.com')->assertSeeInHtml('/admin/employers?review='.$id);
   return true;
  });
  Mail::assertSentCount(1);
 }
 public function test_registration_does_not_email_contact_twice_when_also_admin(): void {
  Mail::fake();
  config(['mail.admin_notification_email'=>'Contact@exowork.in']);
  $this->register();
  Mail::assertSentCount(1);
 }
 public function test_registration_persists_private_profile_and_login(): void {
  $this->register();$user=User::firstOrFail();$e=DB::table('employers')->first();$this->assertAuthenticatedAs($user);$this->assertTrue(Hash::check('SecurePass123',$user->password));$this->assertSame('pending',$e->status);$this->assertSame('EXO-EMP-'.str_pad((string) $e->id,6,'0',STR_PAD_LEFT),$e->code);$this->assertNotNull($e->terms_accepted_at);Storage::disk('local')->assertExists($e->document_path);
  $this->getJson('/employer-api/identity')->assertOk()->assertJsonMissingPath('employer.document_path')->assertJsonPath('employer.legal_name','Acme Industries Ltd')->assertJsonPath('employer.code',$e->code);
  $this->get('/employer-api/document')->assertOk();
  $this->postJson('/auth/logout')->assertOk();$this->postJson('/auth/login',['role'=>'employer','identifier'=>'owner@example.com','password'=>'SecurePass123'])->assertOk()->assertJsonPath('destination','/employer/dashboard');
  $this->postJson('/auth/logout');$this->postJson('/auth/login',['role'=>'employer','identifier'=>'9876543210','password'=>'SecurePass123'])->assertOk();
 }
 public function test_existing_employer_codes_are_converted_to_numeric_record_ids(): void {
  $this->register();$employer=DB::table('employers')->first();
  DB::table('employers')->where('id',$employer->id)->update(['code'=>'EXO-EMP-USKX7ZOKAB']);
  $migration=require database_path('migrations/2026_12_07_000001_use_numeric_employer_codes.php');$migration->up();
  $expected='EXO-EMP-'.str_pad((string)$employer->id,6,'0',STR_PAD_LEFT);
  $this->assertSame($expected,DB::table('employers')->where('id',$employer->id)->value('code'));
  $this->getJson('/employer-api/identity')->assertOk()->assertJsonPath('employer.code',$expected);
 }
 public function test_registered_employer_is_visible_to_admin_and_has_a_review_notification(): void {
  $this->register(); $e=DB::table('employers')->first();
  $admin=User::factory()->create(); DB::table('user_roles')->insert(['user_id'=>$admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
  $this->actingAs($admin)->getJson('/admin-api/employers')->assertOk()->assertJsonPath('employers.0.id',$e->id)->assertJsonPath('counts.pending',1);
  $this->getJson('/admin-api/review-notifications')->assertOk()->assertJsonPath('counts.employers',1)->assertJsonPath('unread_count',1)->assertJsonPath('items.0.kind','employers');
 }
 public function test_registration_requires_consent_and_rejects_honeypot_submissions(): void {
  Mail::fake();
  $this->seed(PlatformRolesSeeder::class);Storage::fake('local');$p=$this->payload();unset($p['document']);$p['terms_accepted']=false;$this->postJson('/auth/register/employer',$p)->assertUnprocessable()->assertJsonValidationErrors(['terms_accepted']);
  $spam=$this->payload();$spam['website_check']='spam';$this->post('/auth/register/employer',$spam,['Accept'=>'application/json'])->assertUnprocessable()->assertJsonValidationErrors('website_check');$this->assertDatabaseCount('employers',0);
  Mail::assertNothingSent();
 }
 public function test_verification_gates_publishing_and_requires_staff_permission(): void {
  $this->register();$owner=User::firstOrFail();$e=DB::table('employers')->first();$job=$this->job();$this->postJson('/employer-api/jobs',$job)->assertOk()->assertJsonPath('summary.draft_jobs',1);
  $id=DB::table('job_posts')->value('id');$job['status']='active';$this->putJson("/employer-api/jobs/$id",$job)->assertUnprocessable()->assertJsonValidationErrors('status');
  $this->patchJson("/admin-api/employers/{$e->id}/review",['status'=>'verified'])->assertForbidden();
  $admin=User::factory()->create();DB::table('user_roles')->insert(['user_id'=>$admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
  $this->actingAs($admin)->patchJson("/admin-api/employers/{$e->id}/review",['status'=>'rejected'])->assertUnprocessable();
  $this->patchJson("/admin-api/employers/{$e->id}/review",['status'=>'verified','review_remarks'=>'Proof checked'])->assertOk();
  $this->actingAs($owner)->putJson("/employer-api/jobs/$id",$job)->assertOk()->assertJsonPath('summary.active_jobs',1);
  $this->assertDatabaseHas('audit_logs',['action'=>'employer.reviewed','subject_id'=>$e->id]);
 }
 public function test_organization_boundaries_and_no_unreleased_candidates(): void {
  $this->register();$this->postJson('/employer-api/jobs',$this->job())->assertOk();$owner=User::firstOrFail();
  DB::table('employers')->update(['status'=>'verified']);
  DB::table('job_posts')->update(['status'=>'active']);
  $other=User::factory()->create();DB::table('user_roles')->insert(['user_id'=>$other->id,'role_id'=>DB::table('roles')->where('key','employer')->value('id')]);
  $otherEmployer=DB::table('employers')->insertGetId(['name'=>'Other','code'=>'OTHER','status'=>'pending','created_at'=>now(),'updated_at'=>now()]);DB::table('organization_memberships')->insert(['user_id'=>$other->id,'employer_id'=>$otherEmployer,'membership_role'=>'owner','status'=>'active','created_at'=>now(),'updated_at'=>now()]);
  $job=DB::table('job_posts')->value('id');$this->actingAs($other)->getJson('/employer-api/workspace')->assertOk()->assertJsonCount(0,'jobs')->assertJsonCount(0,'interviews');
  $this->putJson("/employer-api/jobs/$job",$this->job())->assertNotFound();$this->get('/employer-api/document')->assertNotFound();$this->getJson('/admin-api/employers')->assertForbidden();
  $this->postJson("/employer-api/jobs/$job/share", ['emails'=>['one@example.test']])->assertNotFound();
  $this->actingAs($owner)->getJson('/employer-api/workspace')->assertJsonCount(1,'jobs');
  $center=User::factory()->create();$this->actingAs($center)->getJson('/employer-api/identity')->assertForbidden();
 }
 public function test_job_metrics_report_recorded_views_and_deadline_days(): void {
  $this->register();$this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('jobs.0.applications_count',0)->assertJsonPath('jobs.0.views_count',0)->assertJsonPath('jobs.0.clicks_count',0)->assertJsonPath('jobs.0.days_remaining',30);
  DB::table('job_posts')->update(['application_deadline'=>now()->subDays(2)->toDateString()]);
  $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('jobs.0.days_remaining',0);
  DB::table('job_posts')->update(['application_deadline'=>null]);
  $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('jobs.0.days_remaining',null);
 }
 public function test_profile_change_requires_reverification(): void {
  $this->register();DB::table('employers')->update(['status'=>'verified']);$profile=array_intersect_key($this->payload(),array_flip(['name','legal_name','industry','website','description','gstin','state','district','address','pincode','contact_name','contact_designation','contact_phone','contact_department']));
  $this->postJson('/employer-api/profile',$profile)->assertOk()->assertJsonPath('employer.status','verified');$profile['legal_name']='Acme Updated Ltd';$this->postJson('/employer-api/profile',$profile)->assertOk()->assertJsonPath('employer.status','pending');
 }
 public function test_password_recovery_uses_single_use_tokens_and_generic_email_response(): void {
  $this->register(); $user=User::firstOrFail();
  \Illuminate\Support\Facades\Notification::fake();
  $this->postJson('/auth/employer/password/email',['email'=>$user->email])->assertOk();
  \Illuminate\Support\Facades\Notification::assertSentTo($user,\Illuminate\Auth\Notifications\ResetPassword::class);
  $this->postJson('/auth/employer/password/email',['email'=>'unknown@example.com'])->assertOk()->assertJsonPath('message','If an active employer account uses this email, a password reset link has been sent.');
  $token=\Illuminate\Support\Facades\Password::broker()->createToken($user);
  $payload=['email'=>$user->email,'token'=>$token,'password'=>'NewSecurePass123','password_confirmation'=>'NewSecurePass123'];
  $this->postJson('/auth/employer/password/reset',$payload)->assertOk();
  $this->postJson('/auth/employer/password/reset',$payload)->assertUnprocessable();
  $this->postJson('/auth/logout'); $this->postJson('/auth/login',['role'=>'employer','identifier'=>$user->email,'password'=>'NewSecurePass123'])->assertOk();
 }
 public function test_profile_changes_pause_published_jobs_and_invalid_documents_are_rejected(): void {
  $this->register(); DB::table('employers')->update(['status'=>'verified']); $job=$this->job();$job['status']='active';$this->postJson('/employer-api/jobs',$job)->assertOk();
  $profile=array_intersect_key($this->payload(),array_flip(['name','legal_name','industry','website','description','gstin','state','district','address','pincode','contact_name','contact_designation','contact_phone','contact_department']));$profile['legal_name']='Updated company';
  $this->postJson('/employer-api/profile',$profile)->assertOk()->assertJsonPath('employer.status','pending');$this->assertDatabaseHas('job_posts',['title'=>'Machine Operator','status'=>'draft']);
  $profile['document']=UploadedFile::fake()->create('proof.exe',10,'application/octet-stream');$this->post('/employer-api/profile',$profile,['Accept'=>'application/json'])->assertUnprocessable()->assertJsonValidationErrors('document');
 }

 public function test_registration_can_defer_gstin_document_and_contact_and_complete_them_later(): void {
  $this->seed(PlatformRolesSeeder::class);Storage::fake('local');$data=$this->payload();
  foreach(['gstin','document','contact_name','contact_phone','contact_designation','contact_department'] as $key) unset($data[$key]);
  $this->postJson('/auth/register/employer',$data)->assertCreated();
  $employer=DB::table('employers')->first();$this->assertNull($employer->document_path);$this->assertNull($employer->gstin);$this->assertSame('pending',$employer->status);
  $this->assertSame('Asha Rao',User::first()->name);$this->get('/employer-api/document')->assertNotFound();
  $profile=array_intersect_key($this->payload(),array_flip(['name','legal_name','industry','website','description','gstin','state','district','address','pincode','contact_name','contact_designation','contact_phone','contact_department','document']));
  $this->post('/employer-api/profile',$profile,['Accept'=>'application/json'])->assertOk()->assertJsonPath('employer.gstin','27ABCDE1234F1Z5');Storage::disk('local')->assertExists(DB::table('employers')->value('document_path'));
 }

 public function test_short_signup_creates_a_workspace_before_company_setup(): void {
  $this->seed(PlatformRolesSeeder::class);
  $this->postJson('/auth/register/employer',[
   'name'=>'Acme','legal_name'=>'Acme Ltd','account_name'=>'Asha Rao','email'=>'asha@example.com','password'=>'SecurePass123','password_confirmation'=>'SecurePass123','terms_accepted'=>true,'privacy_accepted'=>true,
  ])->assertCreated();
  $this->assertSame('Asha Rao',User::first()->name);$this->assertNull(User::first()->phone);
  $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('employer.status','pending')->assertJsonPath('summary.active_jobs',0)->assertJsonPath('employer.industry',null)->assertJsonPath('employer.contact_name','Asha Rao');
  $this->postJson('/auth/logout');$this->postJson('/auth/login',['role'=>'employer','identifier'=>'asha@example.com','password'=>'SecurePass123'])->assertOk();
 }


 public function test_candidate_pool_shows_shortlists_per_job_without_releasing_contacts(): void {
  $this->register(); DB::table('employers')->update(['status'=>'verified']);
  $this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $ids=DB::table('job_posts')->pluck('id'); $candidate=$this->eligibleCandidate();
  foreach($ids as $id) $this->postJson("/employer-api/jobs/$id/candidates/{$candidate->id}/shortlist",['shortlisted'=>true])->assertOk();
  $this->getJson('/employer-api/workspace')->assertOk()->assertJsonCount(2,'shortlisted')
   ->assertJsonPath('shortlisted.0.candidate_id',$candidate->id)->assertJsonPath('shortlisted.0.title','Machine Operator')
   ->assertJsonMissingPath('shortlisted.0.whatsapp')->assertJsonMissingPath('shortlisted.0.email');
  $this->postJson("/employer-api/jobs/{$ids[0]}/candidates/{$candidate->id}/shortlist",['shortlisted'=>false])->assertOk();
  $this->getJson('/employer-api/workspace')->assertJsonCount(1,'shortlisted')->assertJsonPath('shortlisted.0.job_post_id',$ids[1]);
  DB::table('job_posts')->where('id',$ids[1])->update(['deleted_at'=>now()]);
  $this->getJson('/employer-api/workspace')->assertJsonCount(0,'shortlisted');
 }
 public function test_pool_tracks_rejection_interview_and_joining_statuses(): void {
  $this->register(); DB::table('employers')->update(['status'=>'verified']);
  $this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $job=DB::table('job_posts')->value('id'); $c=$this->eligibleCandidate();
  $base="/employer-api/jobs/$job/candidates";
  $this->postJson("$base/{$c->id}/shortlist",['shortlisted'=>true])->assertOk();
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.status','shortlisted');
  $application=DB::table('applications')->insertGetId(['candidate_id'=>$c->id,'job_post_id'=>$job,'status'=>'interested','created_at'=>now(),'updated_at'=>now()]);
  $interview=DB::table('interviews')->insertGetId(['application_id'=>$application,'scheduled_at'=>'2026-11-30 20:00:00','status'=>'scheduled','created_at'=>now(),'updated_at'=>now()]);
  $this->getJson('/employer-api/workspace')->assertJsonCount(1,'candidate_pool')->assertJsonPath('candidate_pool.0.status','interview_scheduled')->assertJsonPath('candidate_pool.0.status_month','2026-12')->assertJsonPath('candidate_pool.0.status_date','2026-12-01');
  DB::table('interviews')->where('id',$interview)->update(['status'=>'completed','updated_at'=>'2026-12-01 10:00:00']);
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.status','interviewed');
  DB::table('placement_outcomes')->insert(['application_id'=>$application,'status'=>'joined','joined_on'=>'2027-01-05','created_at'=>now(),'updated_at'=>now()]);
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.status','joined')->assertJsonPath('candidate_pool.0.status_month','2027-01')->assertJsonMissingPath('candidate_pool.0.whatsapp');
  DB::table('placement_outcomes')->where('application_id',$application)->update(['status'=>'rejected','joined_on'=>null]);
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.status','rejected');
  DB::table('placement_outcomes')->delete(); DB::table('interviews')->delete();
  $this->postJson("$base/{$c->id}/skip")->assertOk();
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.status','rejected');
  $other=User::factory()->create(); DB::table('user_roles')->insert(['user_id'=>$other->id,'role_id'=>DB::table('roles')->where('key','employer')->value('id')]);
  $employer=DB::table('employers')->insertGetId(['name'=>'Other','code'=>'POOL-OTHER','status'=>'verified','created_at'=>now(),'updated_at'=>now()]);
  DB::table('organization_memberships')->insert(['user_id'=>$other->id,'employer_id'=>$employer,'status'=>'active','membership_role'=>'owner','created_at'=>now(),'updated_at'=>now()]);
  $this->actingAs($other)->getJson('/employer-api/workspace')->assertJsonCount(0,'candidate_pool');
 }
 public function test_review_again_restores_only_the_owned_job_and_preserves_unlocks(): void {
  $this->register(); $owner=User::firstOrFail(); DB::table('employers')->update(['status'=>'verified']);
  $this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $ids=DB::table('job_posts')->pluck('id'); $c=$this->eligibleCandidate();
  DB::table('job_posts')->where('id',$ids[0])->update(['profile_credits'=>1]);
  $base="/employer-api/jobs/{$ids[0]}/candidates";
  $this->postJson("$base/unlock",['candidate_ids'=>[$c->id]])->assertOk();
  foreach($ids as $id) {
   $this->postJson("/employer-api/jobs/$id/candidates/{$c->id}/shortlist",['shortlisted'=>true])->assertOk();
   $this->postJson("/employer-api/jobs/$id/candidates/{$c->id}/skip")->assertOk();
  }
  $this->getJson('/employer-api/workspace')->assertJsonPath('candidate_pool.0.can_review_again',true);
  $this->getJson("$base?scope=all")->assertJsonCount(0,'candidates');
  $other=User::factory()->create(); DB::table('user_roles')->insert(['user_id'=>$other->id,'role_id'=>DB::table('roles')->where('key','employer')->value('id')]);
  $e=DB::table('employers')->insertGetId(['name'=>'Other','code'=>'RESTORE-OTHER','status'=>'verified','created_at'=>now(),'updated_at'=>now()]);
  DB::table('organization_memberships')->insert(['user_id'=>$other->id,'employer_id'=>$e,'status'=>'active','membership_role'=>'owner','created_at'=>now(),'updated_at'=>now()]);
  $this->actingAs($other)->postJson("$base/{$c->id}/restore")->assertNotFound();
  $this->assertDatabaseCount('job_candidate_skips',2);
  $this->actingAs($owner)->postJson("$base/{$c->id}/restore")->assertOk()->assertJsonPath('restored',true);
  $this->postJson("$base/{$c->id}/restore")->assertOk();
  $this->getJson("$base?scope=all")->assertJsonCount(1,'candidates')->assertJsonPath('candidates.0.unlocked',true)->assertJsonPath('candidates.0.shortlisted',true)->assertJsonPath('balance',0);
  $this->assertDatabaseHas('job_candidate_skips',['job_post_id'=>$ids[1],'candidate_id'=>$c->id]);
  $this->postJson("$base/{$c->id}/skip")->assertOk(); $c->update(['profile_status'=>'inactive']);
  $this->postJson("$base/{$c->id}/restore")->assertNotFound();
  $this->assertDatabaseHas('job_candidate_skips',['job_post_id'=>$ids[0],'candidate_id'=>$c->id]);
 }
 public function test_candidate_district_filter_includes_custom_records_and_distinguishes_states(): void {
  $this->register();
  DB::table('employers')->update(['status' => 'verified']);
  $this->postJson('/employer-api/jobs', $this->job())->assertOk();
  $candidate = $this->eligibleCandidate();
  $candidate->forceFill(['district' => '  Local District ', 'district_is_custom' => true])->save();
  $other = $candidate->replicate()->forceFill([
      'candidate_code' => 'EXO-CAN-OTHER', 'whatsapp' => '9876543223', 'state' => 'Rajasthan',
  ]);
  $other->save();
  $jaipur = $other->replicate()->forceFill([
      'candidate_code' => 'EXO-CAN-JAIPUR', 'whatsapp' => '9876543224', 'district' => 'Jaipur',
  ]);
  $jaipur->save();

  $url = '/employer-api/jobs/'.DB::table('job_posts')->value('id').'/candidates?scope=all';
  $this->getJson($url.'&district=local%20district')->assertOk()->assertJsonPath('total', 2);
  $this->getJson($url.'&state=maharashtra&district=local%20district')->assertOk()
      ->assertJsonPath('total', 1)->assertJsonPath('candidates.0.id', $candidate->id)
      ->assertJsonCount(3, 'district_options')
      ->assertJsonFragment(['district' => 'Local District', 'state' => 'Maharashtra'])
      ->assertJsonFragment(['district' => 'Local District', 'state' => 'Rajasthan']);

  $withLocations = fn (array $locations) => $url.'&'.http_build_query(['locations' => $locations]);
  $this->getJson($withLocations([
      ['state' => 'Maharashtra', 'district' => 'Local District'],
      ['state' => 'Rajasthan', 'district' => 'Jaipur'],
  ]))->assertOk()->assertJsonPath('total', 2)->assertJsonPath('candidates.0.id', $jaipur->id)
      ->assertJsonPath('candidates.1.id', $candidate->id);
  $this->getJson($withLocations([['state' => 'Rajasthan']]))
      ->assertOk()->assertJsonPath('total', 2)->assertJsonCount(3, 'district_options')
      ->assertJsonPath('location_states', ['Maharashtra', 'Rajasthan']);
  $this->getJson($withLocations([['state' => '', 'district' => '']]))->assertUnprocessable();
 }

 public function test_job_search_includes_preferred_locations_and_respects_availability(): void {
  $this->register();
  DB::table('employers')->update(['status' => 'verified']);
  $this->postJson('/employer-api/jobs', $this->job())->assertOk();
  $candidate = $this->eligibleCandidate();
  $candidate->update(['district' => 'Jaipur', 'state' => 'Rajasthan', 'preferred_locations' => ['Pune, Maharashtra']]);
  $url = '/employer-api/jobs/'.DB::table('job_posts')->value('id').'/candidates';
  $this->getJson($url.'?state=Maharashtra&district=Pune')->assertOk()->assertJsonPath('total', 1);
  $this->getJson($url.'?scope=all&state=Rajasthan&district=Pune')->assertJsonPath('total', 0);
  $candidate->update(['availability' => 'No']);
  $this->getJson($url.'?scope=all')->assertJsonPath('total', 0);
  $this->getJson($url)->assertJsonPath('total', 0);
 }

 private function eligibleCandidate(): \App\Models\Candidate {
  return \App\Models\Candidate::forceCreate(['candidate_code'=>'EXO-CAN-TEST','first_name'=>'Asha','last_name'=>'Rao','whatsapp'=>'9876543222','gender'=>'Female','age'=>24,'qualification'=>'ITI','state'=>'Maharashtra','district'=>'Pune','current_location'=>'Pune','permanent_location'=>'Pune','preferred_locations'=>['Pune'],'relocation_preference'=>'No','skills'=>'Machine operation','experience_type'=>'Fresher','expected_monthly_salary'=>15000,'availability'=>'Yes','preferred_industry'=>'Manufacturing','languages'=>['Hindi'],'training_status'=>'Not enrolled','whatsapp_consent'=>true,'terms_accepted_at'=>now(),'privacy_accepted_at'=>now()]);
 }
 public function test_daily_engagement_is_idempotent_and_private_to_owner(): void {
  $this->register();$owner=User::firstOrFail();DB::table('employers')->update(['status'=>'verified']);$job=$this->job();$job['status']='active';$this->postJson('/employer-api/jobs',$job)->assertOk();$id=DB::table('job_posts')->value('id');$candidate=$this->eligibleCandidate();
  $this->actingAs($candidate,'candidate')->getJson('/candidate-api/opportunities')->assertOk()->assertJsonPath('jobs.0.id',$id);
  $event=['event_id'=>(string)\Illuminate\Support\Str::uuid(),'type'=>'impression'];
  $this->postJson("/candidate-api/jobs/$id/events",$event)->assertOk();$this->postJson("/candidate-api/jobs/$id/events",$event)->assertOk();
  $this->postJson("/candidate-api/jobs/$id/events",['event_id'=>(string)\Illuminate\Support\Str::uuid(),'type'=>'click'])->assertOk();$this->assertDatabaseCount('job_engagement_events',2);
  $this->actingAs($owner,'web')->getJson("/employer-api/jobs/$id/stats?days=7")->assertOk()->assertJsonCount(7,'days')->assertJsonPath('days.6.impressions',1)->assertJsonPath('days.6.clicks',1);
  $this->getJson('/employer-api/workspace')->assertJsonPath('jobs.0.views_count',1)->assertJsonPath('jobs.0.clicks_count',1);
  $this->getJson("/employer-api/jobs/$id/stats?days=999")->assertUnprocessable();
  $other=User::factory()->create();$this->actingAs($other)->getJson("/employer-api/jobs/$id/stats")->assertForbidden();
 }
 public function test_pausing_removes_opportunity_and_skips_are_specific_to_job(): void {
  $this->register();$owner=User::firstOrFail();DB::table('employers')->update(['status'=>'verified']);$job=$this->job();$job['status']='active';$this->postJson('/employer-api/jobs',$job)->assertOk();$this->postJson('/employer-api/jobs',$job)->assertOk();$ids=DB::table('job_posts')->pluck('id');$candidate=$this->eligibleCandidate();
  $this->getJson("/employer-api/jobs/{$ids[0]}/candidates")->assertOk()->assertJsonCount(1,'candidates')->assertJsonMissingPath('candidates.0.whatsapp')->assertJsonMissingPath('candidates.0.aadhaar_number');
  $this->getJson("/employer-api/jobs/{$ids[0]}/candidates?search=unrelated")->assertOk()->assertJsonCount(0,'candidates');$this->getJson("/employer-api/jobs/{$ids[0]}/candidates?search=asha&sort=name")->assertOk()->assertJsonCount(1,'candidates');$this->getJson("/employer-api/jobs/{$ids[0]}/candidates?sort=password")->assertUnprocessable();
  $base="/employer-api/jobs/{$ids[0]}/candidates";
  $selection=['candidate_ids'=>[$candidate->id]];
  $second=$candidate->replicate();
  $second->forceFill(['candidate_code'=>'EXO-CAN-SECOND','whatsapp'=>'9876543223'])->save();
  DB::table('job_posts')->where('id',$ids[0])->update(['profile_credits'=>1]);
  $this->postJson("$base/export",$selection)->assertUnprocessable();
  $this->get("$base/{$candidate->id}/resume")->assertNotFound();
  $this->postJson("$base/unlock",['candidate_ids'=>[$candidate->id,$second->id]])->assertUnprocessable();
  $this->assertDatabaseCount('job_candidate_profiles',0);
  \Illuminate\Support\Facades\Storage::fake();
  \Illuminate\Support\Facades\Storage::put('application-resumes/candidate.pdf','resume');
  DB::table('applications')->insert(['job_post_id'=>$ids[0],'candidate_id'=>$candidate->id,'status'=>'interested','resume_path'=>'application-resumes/candidate.pdf','resume_name'=>'Candidate CV.pdf']);
  $this->postJson("$base/unlock",$selection)->assertOk()->assertJsonPath('balance',0)
      ->assertJsonPath('candidates.0.unlocked',true)->assertJsonPath('candidates.0.has_resume',true)
      ->assertJsonMissingPath('candidates.0.resume_path');
  $this->get("$base/{$candidate->id}/resume")->assertDownload('Candidate CV.pdf');
  Storage::delete('application-resumes/candidate.pdf');
  $generated=$this->get("$base/{$candidate->id}/resume")->assertOk()
      ->assertDownload('candidate-'.$candidate->id.'-resume.pdf')->assertHeader('Content-Type','application/pdf');
  $this->assertStringStartsWith('%PDF-', $generated->getContent());
  $this->get("/employer-api/jobs/{$ids[1]}/candidates/{$candidate->id}/resume")->assertNotFound();
  $this->postJson("$base/unlock",$selection)->assertOk()->assertJsonPath('unlocked',0);
  $this->postJson("$base/{$candidate->id}/shortlist",['shortlisted'=>true])->assertOk();
  $this->getJson($base)->assertOk()->assertJsonPath('candidates.0.id',$candidate->id)
      ->assertJsonPath('candidates.0.whatsapp','9876543222')->assertJsonMissingPath('candidates.0.expected_monthly_salary');
  $this->assertStringContainsString('9876543222',$this->postJson("$base/export",$selection)->assertDownload("job-{$ids[0]}-candidates.csv")->streamedContent());
  $this->getJson("/employer-api/jobs/{$ids[1]}/candidates?search=asha")->assertJsonPath('candidates.0.unlocked',false);
  $second->delete();
  $this->postJson("/employer-api/jobs/{$ids[0]}/candidates/{$candidate->id}/skip")->assertOk();$this->postJson("/employer-api/jobs/{$ids[0]}/candidates/{$candidate->id}/skip")->assertOk();$this->assertDatabaseCount('job_candidate_skips',1);
  $this->getJson("/employer-api/jobs/{$ids[0]}/candidates")->assertJsonCount(0,'candidates');$this->getJson("/employer-api/jobs/{$ids[1]}/candidates")->assertJsonCount(1,'candidates');
  $candidate->forceFill(['skills'=>'Unrelated'])->save();$this->getJson("/employer-api/jobs/{$ids[1]}/candidates")->assertJsonCount(0,'candidates');
  $job['status']='paused';$this->putJson("/employer-api/jobs/{$ids[0]}",$job)->assertOk();$this->actingAs($candidate,'candidate')->getJson('/candidate-api/opportunities')->assertJsonCount(1,'jobs');
  $this->postJson("/candidate-api/jobs/{$ids[0]}/events",['event_id'=>(string)\Illuminate\Support\Str::uuid(),'type'=>'click'])->assertNotFound();
  $this->actingAs($owner,'web');$job['status']='active';$this->putJson("/employer-api/jobs/{$ids[0]}",$job)->assertOk();
 }

 public function test_admin_imported_candidates_are_browsable_without_fabricated_acceptance(): void {
  $this->register();DB::table('employers')->update(['status'=>'verified']);$this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $id=DB::table('job_posts')->value('id');$candidate=$this->eligibleCandidate();
  $candidate->update(['terms_accepted_at'=>null,'privacy_accepted_at'=>null,'whatsapp_consent'=>false]);
  $base="/employer-api/jobs/$id/candidates";
  $this->getJson($base)->assertOk()->assertJsonCount(0,'candidates');
  $candidate->update(['registration_source'=>'admin_import','created_by_user_id'=>User::first()->id,'import_data'=>['row'=>2,'values'=>['Qualification'=>'ITI']]]);
  $this->getJson($base)->assertOk()->assertJsonCount(1,'candidates')->assertJsonMissingPath('candidates.0.whatsapp')->assertJsonMissingPath('candidates.0.date_of_birth');
  $this->assertNull($candidate->fresh()->terms_accepted_at);
  $this->assertFalse($candidate->fresh()->whatsapp_consent);
  $candidate->update(['qualification'=>'12th']);DB::table('job_posts')->where('id',$id)->update(['education'=>'12th pass']);
  $this->getJson($base)->assertOk()->assertJsonCount(1,'candidates');
  $candidate->update(['skills'=>'Unrelated']);
  $this->getJson($base)->assertOk()->assertJsonCount(0,'candidates');
  $this->getJson($base.'?scope=all')->assertOk()->assertJsonCount(1,'candidates')->assertJsonPath('candidates.0.job_match',false)->assertJsonPath('pool_total',1)->assertJsonPath('matching_total',0)->assertJsonMissingPath('candidates.0.whatsapp');
  $this->getJson($base.'?scope=matching')->assertOk()->assertJsonCount(0,'candidates');
  $this->getJson($base.'?scope=all&qualification=Graduate')->assertOk()->assertJsonCount(0,'candidates');
  $this->getJson($base.'?scope=invalid')->assertUnprocessable();
  DB::table('job_posts')->where('id',$id)->update(['profile_credits'=>1]);
  $this->postJson($base.'/unlock',['candidate_ids'=>[$candidate->id]])->assertOk()->assertJsonPath('unlocked',1);
  $this->getJson($base.'?scope=all')->assertOk()->assertJsonPath('candidates.0.unlocked',true);
  $this->postJson($base.'/'.$candidate->id.'/shortlist',['shortlisted'=>true])->assertOk();

 }

 public function test_employer_login_accepts_work_email_or_normalized_mobile_and_rejects_disabled_accounts(): void {
  $this->register();$owner=User::firstOrFail();
  foreach(['OWNER@EXAMPLE.COM','9876543210','+91 98765 43210'] as $identifier) {
   $this->postJson('/auth/logout')->assertOk();
   $this->postJson('/auth/login',['role'=>'employer','identifier'=>$identifier,'password'=>'SecurePass123'])->assertOk()->assertJsonPath('destination','/employer/dashboard');
   $this->getJson('/employer-api/workspace')->assertOk()->assertJsonPath('employer.email','owner@example.com');
  }
  DB::table('users')->where('id',$owner->id)->update(['status'=>'inactive']);
  $this->getJson('/employer-api/workspace')->assertForbidden();
  $this->getJson('/employer-api/identity')->assertForbidden();
  $this->postJson('/auth/logout');
  $this->postJson('/auth/login',['role'=>'employer','identifier'=>'owner@example.com','password'=>'SecurePass123'])->assertUnprocessable();
 }
 public function test_summary_uses_saved_pool_records_and_only_upcoming_interviews(): void {
  $this->register();DB::table('employers')->update(['status'=>'verified']);$this->postJson('/employer-api/jobs',$this->job())->assertOk();
  $job=DB::table('job_posts')->value('id');$candidate=$this->eligibleCandidate();
  $this->postJson("/employer-api/jobs/$job/candidates/{$candidate->id}/shortlist",['shortlisted'=>true])->assertOk();
  $this->getJson('/employer-api/workspace')->assertJsonPath('summary.candidates',1)->assertJsonPath('summary.interviews',0);
  $application=DB::table('applications')->insertGetId(['job_post_id'=>$job,'candidate_id'=>$candidate->id,'status'=>'shortlisted','created_at'=>now(),'updated_at'=>now()]);
  foreach([now()->subDay(),now()->addDay()] as $when)DB::table('interviews')->insert(['application_id'=>$application,'status'=>'scheduled','scheduled_at'=>$when,'created_at'=>now(),'updated_at'=>now()]);
  $this->getJson('/employer-api/workspace')->assertJsonPath('summary.candidates',1)->assertJsonPath('summary.interviews',1)->assertJsonCount(2,'interviews');
 }
 public function test_job_edit_conflicts_are_rejected_and_deadline_uses_india_calendar(): void {
  $this->travelTo(\Carbon\Carbon::parse('2026-12-03 20:00:00','UTC'));
  $this->register();DB::table('employers')->update(['status'=>'verified']);$job=$this->job();$job['status']='active';$job['application_deadline']='2026-12-04';
  $saved=$this->postJson('/employer-api/jobs',$job)->assertOk()->assertJsonPath('jobs.0.days_remaining',0)->json('jobs.0');
  $this->putJson('/employer-api/jobs/'.$saved['id'],[...$job,'title'=>'Saved update','expected_updated_at'=>$saved['updated_at']])->assertOk();
  $this->putJson('/employer-api/jobs/'.$saved['id'],[...$job,'expected_updated_at'=>'2000-01-01 00:00:00'])->assertConflict();
  $this->assertDatabaseHas('job_posts',['id'=>$saved['id'],'title'=>'Saved update']);
 }
 public function test_logout_rotates_csrf_token_and_allows_a_fresh_employer_login(): void {
  $this->register();$this->postJson('/auth/logout');
  $login=$this->postJson('/auth/login',['role'=>'employer','identifier'=>'owner@example.com','password'=>'SecurePass123'])->assertOk()->json('csrf_token');
  $logout=$this->postJson('/auth/logout')->assertOk()->json('csrf_token');$this->assertNotSame($login,$logout);
  $this->postJson('/auth/login',['role'=>'employer','identifier'=>'owner@example.com','password'=>'SecurePass123'])->assertOk();
 }
}
