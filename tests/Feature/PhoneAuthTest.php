<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache, Hash, Http};
use App\Services\{AuthVerification, CommunicationSettings};
use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
class PhoneAuthTest extends TestCase {
 use RefreshDatabase;

 public function test_admin_can_configure_up_to_three_unused_test_phones_on_any_host(): void
 {
  $this->localPhoneTesting();
  $this->seed(\Database\Seeders\LocalSuperAdminSeeder::class);
  $this->actingAs(User::where('email', 'exowork@gmail.com')->firstOrFail());
  User::factory()->create(['phone' => '9876543210']);

  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => ['9876543210']])
   ->assertUnprocessable()->assertJsonValidationErrors('test_phone_numbers.0');
  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => ['9876543211', '9876543211']])
   ->assertUnprocessable()->assertJsonValidationErrors('test_phone_numbers.1');
  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => ['9876543211', '9876543212', '9876543213', '9876543214']])
   ->assertUnprocessable()->assertJsonValidationErrors('test_phone_numbers');
  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => ['9876543211', '9876543212', '9876543213'], 'test_phone_send_whatsapp' => true])
   ->assertOk()->assertJsonPath('test_phone_send_whatsapp', true);
  $this->getJson('/auth/settings')->assertExactJson(['login_enabled' => true, 'registration_enabled' => true]);
  $this->putJson('https://exowork.example.test/admin-api/authentication', ['test_phone_send_whatsapp' => false])
   ->assertOk()->assertJsonPath('test_phone_fixed_code', false)->assertJsonCount(3, 'test_phone_numbers');
 }

 public function test_independent_delivery_and_immediate_resends_for_first_login(): void
 {
  $this->seed(\Database\Seeders\LocalSuperAdminSeeder::class);
  $this->actingAs(User::where('email', 'exowork@gmail.com')->firstOrFail());
  $phones = ['9876543211', '9876543212', '9876543213'];
  $this->putJson('/admin-api/authentication', [
   'test_phone_numbers' => $phones, 'test_phone_whatsapp_numbers' => [$phones[1]],
  ])->assertOk()->assertJsonPath('test_phone_whatsapp_numbers', [$phones[1]]);
  auth()->logout();
  $this->withCredentials();
  $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldReceive('send')->once()
   ->with($phones[1], 'registration', \Mockery::type('string'))->andReturn(100);
  foreach ([$phones[0], $phones[2], $phones[0], $phones[0], $phones[0], $phones[0]] as $phone) {
   $challenge = $this->postJson('/auth/otp/send', ['phone' => $phone, 'role' => 'candidate', 'purpose' => 'login'])
    ->assertOk()->assertJsonPath('retry_after', 0)->assertJsonPath('delivery_status', 'delivered')->json('challenge_id');
   $this->withCookie(config('session.cookie'), session()->getId());
  }
  $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => '123456'])
   ->assertOk()->assertJsonStructure(['verification_token', 'registration_url']);
  $this->postJson('/auth/otp/send', ['phone' => $phones[1], 'role' => 'candidate', 'purpose' => 'login'])
   ->assertOk()->assertJsonPath('delivery_status', 'accepted');
 }

 public function test_superadmin_can_move_the_conflicting_public_account_to_an_unused_phone(): void
 {
  $this->seed(\Database\Seeders\LocalSuperAdminSeeder::class);
  $admin = User::where('email', 'exowork@gmail.com')->firstOrFail();
  $this->actingAs($admin);
  $phone = '9876543210';
  $owner = User::factory()->create(['phone' => $phone]);
  \Illuminate\Support\Facades\DB::table('user_roles')->insert([
   'user_id' => $owner->id,
   'role_id' => \Illuminate\Support\Facades\DB::table('roles')->where('key', 'employer')->value('id'),
  ]);
  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => [$phone]])
   ->assertUnprocessable()->assertJsonPath('code', 'TEST_PHONE_IN_USE')->assertJsonPath('accounts.0.id', $owner->id);
  $this->postJson('/admin-api/test-phone-account/check', compact('phone'))
   ->assertOk()->assertJsonPath('used', true)->assertJsonPath('accounts.0.id', $owner->id);
  $move = ['type' => 'user', 'id' => $owner->id, 'phone' => $phone, 'replacement_phone' => '9876543211'];
  $this->patchJson('/admin-api/test-phone-account', [...$move, 'current_password' => 'wrong'])
   ->assertUnprocessable()->assertJsonValidationErrors('current_password');
  $this->patchJson('/admin-api/test-phone-account', [...$move, 'current_password' => '123456789'])->assertOk();
  $this->assertSame('9876543211', $owner->fresh()->phone);
  $this->assertDatabaseHas('audit_logs', ['subject_id' => $owner->id, 'action' => 'admin.account_phone_changed']);
  $this->putJson('/admin-api/authentication', ['test_phone_numbers' => [$phone]])->assertOk()->assertJsonPath('test_phone_numbers.0', $phone);
 }

 public function test_live_host_sends_a_fresh_registration_code_for_new_test_employer_login(): void
 {
  $phone = '9876543211';
  app(CommunicationSettings::class)->save('authentication', [
   'test_phone_numbers' => [$phone], 'test_phone_whatsapp_numbers' => [$phone],
  ]);
  $sentCode = null;
  $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldReceive('send')->once()
   ->withArgs(function ($recipient, $purpose, $code) use ($phone, &$sentCode) {
    $sentCode = $code;
    return $recipient === $phone && $purpose === 'registration';
   })->andReturn(100);
  $this->withCredentials();
  $challenge = $this->postJson('https://exowork.example.test/auth/otp/send', ['phone' => $phone, 'role' => 'employer', 'purpose' => 'login'])
   ->assertOk()->assertJsonPath('delivery_status', 'accepted')->json('challenge_id');
  $this->withCookie(config('session.cookie'), session()->getId());
  $this->assertFalse(Cache::get('otp:'.$challenge)['fixed_test_code']);
  $token = $this->postJson('https://exowork.example.test/auth/otp/verify', ['challenge_id' => $challenge, 'code' => $sentCode])
   ->assertOk()->assertJsonPath('registration_url', '/register/employer')->assertJsonPath('phone', $phone)->json('verification_token');
  $this->assertArrayHasKey('test_account_phone', Cache::get('registration-proof:'.hash('sha256', $token)));
 }

 public function test_test_account_removed_during_login_can_continue_to_registration(): void
 {
  $this->localPhoneTesting();
  $phone = '9876543211';
  app(CommunicationSettings::class)->save('authentication', ['test_phone_numbers' => [$phone]]);
  $this->mock(\App\Services\PhoneLoginAccount::class)->shouldReceive('latestTestAccountPhone')
   ->twice()->with($phone, 'employer')->andReturn('012345678901234', null);
  $this->verifyTestPhone($phone, 'employer', 'login')->assertOk()
   ->assertJsonPath('registration_url', '/register/employer')->assertJsonStructure(['verification_token']);
  $this->getJson('/auth/registration-session?role=employer')->assertJsonPath('proof.phone', $phone);
  $this->assertGuest('web');
 }

 public function test_logout_only_retires_the_signed_in_demo_and_idle_cleanup_skips_active_sessions(): void
 {
  $this->seed(PlatformRolesSeeder::class);
  $phone = '9876543211';
  app(CommunicationSettings::class)->save('authentication', ['test_phone_numbers' => [$phone]]);
  $regular = User::factory()->create(['phone' => '9876543212', 'status' => 'active']);
  $roleId = \Illuminate\Support\Facades\DB::table('roles')->where('key', 'training_partner')->value('id');
  $demos = [];
  foreach (['012345678901234', '012345678901235'] as $alias) {
   $demo = User::factory()->create(['phone' => $alias, 'test_phone' => $phone, 'status' => 'active']);
   \Illuminate\Support\Facades\DB::table('user_roles')->insert(['user_id' => $demo->id, 'role_id' => $roleId]);
   $demos[] = $demo;
  }
  $this->actingAs($demos[0])->postJson('/auth/logout')->assertOk();
  $this->assertNull($demos[0]->fresh()->test_phone);
  $this->assertSame($phone, $demos[1]->fresh()->test_phone);
  $this->actingAs($demos[0]->fresh())->getJson('/auth/profile-password')->assertUnauthorized();
  $this->actingAs($regular)->postJson('/auth/logout')->assertOk();
  $this->travel(config('session.lifetime') - 1)->minutes();
  $this->actingAs($demos[1])->getJson('/auth/profile-password')->assertOk();
  $this->travel(2)->minutes();
  app(\App\Services\DemoAccounts::class)->expireIdle();
  $this->assertSame($phone, $demos[1]->fresh()->test_phone);
  $this->assertSame($regular->email, $regular->fresh()->email);
  $this->assertSame('active', $regular->fresh()->status);
 }

 public function test_demo_logout_and_expiry_free_the_email_and_restart_registration(): void
 {
  $this->localPhoneTesting();
  $this->seed(PlatformRolesSeeder::class);
  $phone = '9876543211';
  app(CommunicationSettings::class)->save('authentication', ['test_phone_numbers' => [$phone]]);
  $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldNotReceive('send');

  foreach (['first', 'second'] as $account) {
   $token = $this->verifyTestPhone($phone, 'center', 'registration')->assertOk()->json('verification_token');
   $this->getJson('/auth/registration-session?role=center')
    ->assertJsonPath('proof.phone', $phone)->assertJsonMissingPath('proof.test_account_phone');
   $this->postJson('/auth/register/training-center', [
    'center_name' => 'Test Center '.$account, 'email' => 'demo@example.test', 'phone' => $phone,
    'password' => 'SecurePass123', 'password_confirmation' => 'SecurePass123', 'state' => 'Delhi',
    'district' => 'Central', 'verification_token' => $token,
   ])->assertCreated();
   $this->withCookie(config('session.cookie'), session()->getId());
   if ($account === 'first') {
    $this->postJson('/auth/logout')->assertOk();
    $this->assertDatabaseMissing('users', ['email' => 'demo@example.test']);
   }
  }
  $this->mock(\App\Services\AccountCodeDelivery::class)->shouldNotReceive('send');
  $challenge = $this->postJson('/auth/account-code/send', [
   'purpose' => 'reset', 'channel' => 'whatsapp', 'role' => 'center', 'phone' => $phone,
  ])->assertOk()->assertJsonPath('retry_after', 0)->json('challenge_id');
  $reset = $this->postJson('/auth/account-code/verify', [
   'purpose' => 'reset', 'challenge_id' => $challenge, 'code' => '123456',
  ])->assertOk()->json('reset_token');
  $this->postJson('/auth/account-code/reset', [
   'reset_token' => $reset, 'password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123',
  ])->assertOk();
  $this->assertTrue(Hash::check('NewPassword123', User::where('email', 'demo@example.test')->value('password')));
  $this->verifyTestPhone($phone, 'center', 'login')->assertOk()->assertJsonPath('destination', '/center/onboarding');
  $this->assertAuthenticatedAs(User::where('email', 'demo@example.test')->firstOrFail(), 'web');
  $this->travel(config('session.lifetime') + 1)->minutes();
  $this->app['auth']->forgetGuards();
  $this->withCookie(config('session.cookie'), str_repeat('a', 40));
  $this->verifyTestPhone($phone, 'center', 'login')->assertOk()->assertJsonStructure(['verification_token']);
  $this->assertDatabaseMissing('users', ['email' => 'demo@example.test']);
  $this->assertDatabaseMissing('training_centers', ['deleted_at' => null]);
  $token = $this->verifyTestPhone($phone, 'employer', 'login')->assertOk()
   ->assertJsonPath('registration_url', '/register/employer')->json('verification_token');
  $this->postJson('/auth/register/employer', [
   'account_name' => 'Test Owner', 'name' => 'Test Employer', 'legal_name' => 'Test Employer Ltd',
   'email' => 'demo@example.test', 'phone' => $phone, 'password' => 'SecurePass123',
   'password_confirmation' => 'SecurePass123', 'terms_accepted' => true, 'privacy_accepted' => true,
   'verification_token' => $token,
  ])->assertCreated();
  $this->withCookie(config('session.cookie'), session()->getId());
  $this->postJson('/auth/logout')->assertOk();
  $this->assertDatabaseMissing('users', ['test_phone' => $phone]);
  $this->assertDatabaseMissing('employers', ['deleted_at' => null]);
  $this->verifyTestPhone($phone, 'employer', 'login')->assertOk()->assertJsonPath('registration_url', '/register/employer');
  $this->assertGuest('web');
 }

 public function test_whatsapp_sends_a_fresh_code_and_removing_the_number_revokes_the_challenge(): void
 {
  $this->localPhoneTesting();
  config(['whatsapp.dev_mode' => true]);
  $phone = '9876543211';
  $settings = ['test_phone_numbers' => [$phone], 'test_phone_send_whatsapp' => true];
  app(CommunicationSettings::class)->save('authentication', $settings);
  $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldReceive('send')->twice()
   ->withArgs(function ($recipient, $purpose, $code) use ($phone, &$sentCode) {
    $sentCode = $code;
    return $recipient === $phone && $purpose === 'registration';
   })->andReturn(100);

  $challenge = $this->postJson('/auth/otp/send', ['phone' => $phone, 'role' => 'candidate', 'purpose' => 'registration'])
   ->assertOk()->assertJsonPath('delivery_status', 'accepted')->json('challenge_id');
  $this->withCookie(config('session.cookie'), session()->getId());
  $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => $sentCode])
   ->assertOk()->assertJsonPath('phone', $phone);

  $this->travel(61)->seconds();
  $challenge = $this->postJson('/auth/otp/send', ['phone' => $phone, 'role' => 'candidate', 'purpose' => 'registration'])
   ->assertOk()->json('challenge_id');
  $this->withCookie(config('session.cookie'), session()->getId());
  app(CommunicationSettings::class)->save('authentication', ['test_phone_numbers' => []]);
  $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => '123456'])->assertUnprocessable();
 }

 private function localPhoneTesting(): void
 {
  $this->app->instance('env', 'local');
  config(['app.url' => 'http://localhost']);
  $this->withoutMiddleware(\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class);
  $this->withCredentials();
 }

 private function verifyTestPhone(string $phone, string $role, string $purpose): \Illuminate\Testing\TestResponse
 {
  $this->travel(61)->seconds();
  $challenge = $this->postJson('/auth/otp/send', compact('phone', 'role', 'purpose'))
   ->assertOk()->assertJsonPath('delivery_status', 'delivered')->json('challenge_id');

  $this->withCookie(config('session.cookie'), session()->getId());
  $response = $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => '123456']);
  $this->withCookie(config('session.cookie'), session()->getId());

  return $response;
 }
 public function test_access_switches_and_template_settings_save_independently(): void {
  $this->seed(\Database\Seeders\LocalSuperAdminSeeder::class);
  $this->actingAs(User::where('email','exowork@gmail.com')->firstOrFail());
  app(CommunicationSettings::class)->save('authentication',['login_enabled'=>false,'registration_enabled'=>true,'template_name'=>'existing_otp','template_language'=>'en_US','gupshup_template_id'=>'existing-id']);
  $this->putJson('/admin-api/authentication',['template_name'=>'new_otp','template_language'=>'en_US','gupshup_template_id'=>'new-id'])->assertOk()->assertJsonPath('login_enabled',false)->assertJsonPath('registration_enabled',true);
  $this->putJson('/admin-api/authentication',['login_enabled'=>true,'registration_enabled'=>false])->assertOk()->assertJsonPath('template_name','new_otp')->assertJsonPath('gupshup_template_id','new-id');
  $this->putJson('/admin-api/authentication',['template_language'=>''])->assertUnprocessable();
 }
 public function test_defaults_and_registration_cannot_be_bypassed(): void {
  $this->getJson('/auth/settings')->assertOk()->assertExactJson(['login_enabled'=>true,'registration_enabled'=>true]);
  $this->postJson('/auth/register/employer',['phone'=>'9876543211'])->assertUnprocessable()->assertJsonValidationErrors('phone');
  $this->postJson('/auth/register/training-center',['phone'=>'9876543211'])->assertUnprocessable()->assertJsonValidationErrors('phone');
 }
 public function test_proof_matches_phone_and_role_and_expires(): void {
  Cache::put('registration-proof:'.hash('sha256','proof'),['phone'=>'9876543211','role'=>'employer'],now()->addMinute());
  $service=app(AuthVerification::class);
  $r=\Illuminate\Http\Request::create('/','POST',['verification_token'=>'proof']);
  $service->requireRegistration($r,'employer','9876543211');
  try{$service->requireRegistration($r,'center','9876543211');$this->fail('Wrong role accepted');}catch(\Illuminate\Validation\ValidationException $e){$this->assertArrayHasKey('phone',$e->errors());}
  $this->travel(2)->minutes();
  $this->expectException(\Illuminate\Validation\ValidationException::class);
  $service->requireRegistration($r,'employer','9876543211');
 }
 public function test_settings_are_protected_and_disabled_registration_uses_legacy_validation(): void {
  $this->putJson('/admin-api/authentication',[])->assertUnauthorized();
  app(CommunicationSettings::class)->save('authentication',['registration_enabled'=>false,'login_enabled'=>false]);
  $this->getJson('/auth/settings')->assertJsonPath('login_enabled',false);
  $this->postJson('/auth/register/training-center',['phone'=>'9876543211'])->assertJsonValidationErrors('center_name');
  $this->postJson('/auth/otp/send',['phone'=>'9876543211','role'=>'center','purpose'=>'login'])->assertForbidden();
 }
 public function test_registered_user_number_cannot_request_registration_otp_for_any_role(): void {
  User::factory()->create(['phone'=>'9876543211']);
  $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldNotReceive('send');

  foreach (['candidate', 'employer', 'center'] as $role) {
   $this->postJson('/auth/otp/send', ['phone'=>'9876543211','role'=>$role,'purpose'=>'registration'])
    ->assertUnprocessable()->assertJsonPath('code', 'PHONE_ALREADY_REGISTERED')->assertJsonMissingPath('challenge_id');
  }
 }
 public function test_otp_is_single_use_and_logs_in_only_with_assigned_role(): void {
  $this->seed(PlatformRolesSeeder::class);
  $user=User::factory()->create(['phone'=>'9876543211','status'=>'active']);
  \Illuminate\Support\Facades\DB::table('user_roles')->insert(['user_id'=>$user->id,'role_id'=>\Illuminate\Support\Facades\DB::table('roles')->where('key','training_partner')->value('id')]);
  $this->withSession(['ready'=>true]);
  $id=str_repeat('a',64);
  $request=\Illuminate\Http\Request::create('/auth/otp/verify','POST',['challenge_id'=>$id,'code'=>'123456']);
  $request->setLaravelSession(session()->driver());
  Cache::put('otp:'.$id,['phone'=>'9876543211','role'=>'candidate','purpose'=>'login','hash'=>Hash::make('123456'),'session'=>hash('sha256',$request->session()->getId())],300);
  $response=app(\App\Http\Controllers\PhoneAuthController::class)->verify($request);
  $this->assertSame('/center/dashboard',$response->getData(true)['destination']);
  $this->assertAuthenticatedAs($user);
  $this->assertNull(Cache::get('otp:'.$id));
  $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);
  app(\App\Http\Controllers\PhoneAuthController::class)->verify($request);
 }
 public function test_delivery_verification_and_resend_cooldown(): void {
  app(CommunicationSettings::class)->save('authentication',['template_name'=>'exowork_verify','template_language'=>'en_US']);
  $code=null;
  \Illuminate\Support\Facades\DB::table('whatsapp_templates')->where('system_key','auth_otp')->update(['name'=>'exowork_verify','review_status'=>'approved','meta_status'=>'APPROVED','account_id'=>'test-account']);
  $this->mock(\App\Services\WhatsAppCloud::class, function($mock) use (&$code) {
   $mock->shouldReceive('accountId')->andReturn('test-account');
   $spec=\App\Services\WhatsAppTemplateCatalog::get('auth_otp');
   $mock->shouldReceive('manageTemplates')->andReturn([['id'=>'remote-otp','name'=>$spec['name'],'language'=>$spec['language'],'category'=>'AUTHENTICATION','status'=>'APPROVED','components'=>[['type'=>'BODY','text'=>$spec['body']],['type'=>'BUTTONS','buttons'=>[['type'=>'OTP','otp_type'=>'COPY_CODE']]]]]]);
   $mock->shouldReceive('send')->once()->withArgs(function($phone,$template,$parameters) use (&$code){$code=$parameters[0];return $phone==='919876543211'&&$template['authentication']===true;})->andReturn(new \Illuminate\Http\Client\Response(new \GuzzleHttp\Psr7\Response(200,[],json_encode(['messages'=>[['id'=>'test']]]))));
  });
  $request=\Illuminate\Http\Request::create('/auth/otp/send','POST',['phone'=>'9876543211','role'=>'employer','purpose'=>'registration']);
  $request->setLaravelSession(session()->driver());
  $controller=app(\App\Http\Controllers\PhoneAuthController::class);
  $sent=$controller->send($request)->getData(true);
  $request->replace(['challenge_id'=>$sent['challenge_id'],'code'=>$code]);
  $proof=$controller->verify($request)->getData(true);
  $this->assertSame('9876543211',$proof['phone']);
  $request->merge(['verification_token'=>$proof['verification_token']]);
  app(AuthVerification::class)->requireRegistration($request,'employer','9876543211');
  $request->replace(['phone'=>'9876543211','role'=>'employer','purpose'=>'registration']);
  $limited=$controller->send($request);
  $this->assertSame(429, $limited->getStatusCode());
  $this->assertGreaterThan(0, $limited->getData(true)['retry_after']);
 }

}
