<?php
namespace Tests\Feature;

use App\Models\User;
use App\Services\WhatsAppOtpSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Http, RateLimiter};
use Tests\TestCase;

class PhoneLoginAccountTest extends TestCase
{
 use RefreshDatabase;
 public function test_unknown_number_receives_otp_for_registration(): void {
  Http::preventStrayRequests();
  $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->andReturn(1);
  foreach(['candidate'=>'candidate','center'=>'training-center','employer'=>'employer'] as $role=>$path) {
   RateLimiter::clear('phone-otp:'.hash('sha256','9876543211'));
   $this->postJson('/auth/otp/send',['phone'=>'9876543211','role'=>$role,'purpose'=>'login'])
    ->assertOk()->assertJsonStructure(['challenge_id']);
  }
  $this->assertDatabaseCount('whatsapp_messages',0);
 }
 public function test_wrong_role_receives_otp_for_existing_account(): void {
  $this->seed(\Database\Seeders\PlatformRolesSeeder::class);
  $user=User::factory()->create(['phone'=>'9876543211','status'=>'active']);
  foreach(['training_partner','employer'] as $key) DB::table('user_roles')->insert(['user_id'=>$user->id,'role_id'=>DB::table('roles')->where('key',$key)->value('id')]);
  $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->andReturn(1);
  $this->postJson('/auth/otp/send',['phone'=>'9876543211','role'=>'candidate','purpose'=>'login'])
   ->assertOk()->assertJsonStructure(['challenge_id']);
  $this->assertSame('employer', app(\App\Services\PhoneLoginAccount::class)->resolveRole('9876543211', 'candidate'));
 }
 public function test_new_login_number_verifies_into_registration_with_role_bound_proof(): void {
  $this->withSession(['ready'=>true]);
  $code=null;
  $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->once()->withArgs(function($phone,$purpose,$value) use (&$code) {$code=$value;return $phone==='9876543299' && $purpose==='registration';})->andReturn(1);
  $request=\Illuminate\Http\Request::create('/auth/otp/send','POST',['phone'=>'9876543299','role'=>'candidate','purpose'=>'login']);
  $request->setLaravelSession(session()->driver());
  $controller=app(\App\Http\Controllers\PhoneAuthController::class);
  $sent=$controller->send($request)->getData(true);
  $request->replace(['challenge_id'=>$sent['challenge_id'],'code'=>$code]);
  $proof=$controller->verify($request)->getData(true);
  $this->assertSame('/register/candidate',$proof['registration_url']);
  $this->assertSame('candidate',$proof['role']);
  $request->merge(['verification_token'=>$proof['verification_token']]);
  app(\App\Services\AuthVerification::class)->requireRegistration($request,'candidate','9876543299');
  $this->assertDatabaseCount('candidates',0);
 }
 public function test_login_resumes_existing_candidate_draft_after_phone_verification(): void {
  $phone='9876543298';
  \App\Models\CandidateDraft::create(['token_hash'=>hash('sha256','synthetic-draft'),
   'phone_hash'=>\App\Services\CandidateProgress::phoneHash($phone),
   'payload'=>['fullName'=>'Synthetic Candidate','personalSection'=>'education'],
   'last_step'=>1,'registration_source'=>'public','expires_at'=>now()->addDays(30)]);
  $this->withSession(['ready'=>true]);$code=null;
  $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->once()->withArgs(function($to,$purpose,$value) use (&$code,$phone){$code=$value;return $to===$phone&&$purpose==='registration';})->andReturn(1);
  $request=\Illuminate\Http\Request::create('/auth/otp/send','POST',['phone'=>$phone,'role'=>'candidate','purpose'=>'login']);
  $request->setLaravelSession(session()->driver());$controller=app(\App\Http\Controllers\PhoneAuthController::class);
  $sent=$controller->send($request)->getData(true);$request->replace(['challenge_id'=>$sent['challenge_id'],'code'=>$code]);
  $proof=$controller->verify($request)->getData(true);
  $this->assertSame('/register/candidate?step=1&section=education',$proof['registration_url']);
  $this->assertNotEmpty($proof['verification_token']);$this->assertDatabaseCount('candidates',0);
 }
 public function test_matching_role_can_request_otp_and_registration_does_not_require_existing_account(): void {
  $this->seed(\Database\Seeders\PlatformRolesSeeder::class);
  $user=User::factory()->create(['phone'=>'9876543211','status'=>'active']);
  DB::table('user_roles')->insert(['user_id'=>$user->id,'role_id'=>DB::table('roles')->where('key','training_partner')->value('id')]);
  $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->twice()->andReturn(1);
  $this->postJson('/auth/otp/send',['phone'=>'9876543211','role'=>'center','purpose'=>'login'])->assertOk()->assertJsonStructure(['challenge_id']);
  $this->postJson('/auth/otp/send',['phone'=>'9876543212','role'=>'employer','purpose'=>'registration'])->assertOk()->assertJsonStructure(['challenge_id']);
 }
}
