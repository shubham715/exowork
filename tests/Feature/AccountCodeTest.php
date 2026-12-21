<?php

namespace Tests\Feature;

use App\Models\Candidate;
use App\Models\User;
use App\Services\WhatsAppOtpSender;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Mail};
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AccountCodeTest extends TestCase
{
    use RefreshDatabase;

    public static function roles(): array
    {
        return [
            'candidate' => ['candidate', '/candidate/opportunities', 'candidate'],
            'employer' => ['employer', '/employer/dashboard', 'web'],
            'training partner' => ['center', '/center/dashboard', 'web'],
        ];
    }

    #[DataProvider('roles')]
    public function test_email_code_signs_in_the_selected_account(string $role, string $destination, string $guard): void
    {
        $account = $this->account($role);
        $id = $this->postJson('/auth/account-code/send', [
            'role' => $role, 'purpose' => 'login', 'channel' => 'email', 'email' => strtoupper($account->email),
        ])->assertOk()->json('challenge_id');
        $code = $this->emailCode($account->email);

        $this->postJson('/auth/account-code/verify', ['purpose' => 'reset', 'challenge_id' => $id, 'code' => $code])
            ->assertUnprocessable()->assertJsonPath('code', 'code_expired');
        $payload = ['purpose' => 'login', 'challenge_id' => $id, 'code' => $code];
        $this->postJson('/auth/account-code/verify', $payload)->assertOk()->assertJsonPath('destination', $destination);
        $this->assertAuthenticatedAs($account, $guard);
        $this->postJson('/auth/account-code/verify', $payload)->assertUnprocessable()->assertJsonPath('code', 'code_expired');
    }

    public static function resetAccounts(): array
    {
        $cases = [];
        foreach (self::roles() as $label => [$role, $destination, $guard]) {
            foreach (['email', 'whatsapp'] as $channel) {
                $cases["$label via $channel"] = [$role, $destination, $guard, $channel];
            }
        }

        return $cases;
    }

    #[DataProvider('resetAccounts')]
    public function test_verified_reset_changes_password_and_requires_login(string $role, string $destination, string $guard, string $channel): void
    {
        $account = $this->account($role);
        $phone = $account instanceof Candidate ? $account->whatsapp : $account->phone;
        $code = '';
        if ($channel === 'whatsapp') {
            $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->once()
                ->withArgs(function ($number, $purpose, $value) use ($phone, &$code) {
                    $code = $value;
                    return $number === $phone && $purpose === 'reset';
                })->andReturn(1);
        }
        $id = $this->postJson('/auth/account-code/send', [
            'role' => $role, 'purpose' => 'reset', 'channel' => $channel, 'email' => $account->email, 'phone' => $phone,
        ])->assertOk()->json('challenge_id');
        if ($channel === 'email') {
            $code = $this->emailCode($account->email);
        }

        $verify = ['purpose' => 'reset', 'challenge_id' => $id];
        $this->postJson('/auth/account-code/verify', [...$verify, 'code' => '000000'])
            ->assertUnprocessable()->assertJsonPath('code', 'wrong_code');
        $token = $this->postJson('/auth/account-code/verify', [...$verify, 'code' => $code])->assertOk()->json('reset_token');
        $this->postJson('/auth/account-code/verify', [...$verify, 'code' => $code])->assertUnprocessable();
        $this->assertGuest($guard);

        $reset = ['reset_token' => $token, 'password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
        $this->postJson('/auth/account-code/reset', [...$reset, 'password_confirmation' => 'wrong'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->postJson('/auth/account-code/reset', $reset)->assertOk();
        $this->assertGuest($guard);
        $this->postJson('/auth/account-code/reset', $reset)->assertUnprocessable()->assertJsonPath('code', 'reset_expired');

        $login = ['role' => $role, 'identifier' => $account->email];
        $this->postJson('/auth/login', [...$login, 'password' => 'OldPassword123'])->assertUnprocessable();
        $this->postJson('/auth/login', [...$login, 'password' => $reset['password']])->assertOk()->assertJsonPath('destination', $destination);
        $this->assertAuthenticatedAs($account, $guard);
    }

    public function test_code_requests_do_not_send_to_unknown_inactive_or_staff_accounts(): void
    {
        $account = $this->account('center');
        DB::table('user_roles')->insert(['user_id' => $account->id, 'role_id' => DB::table('roles')->where('key', 'admin')->value('id')]);
        $candidate = $this->account('candidate');
        $candidate->update(['profile_status' => 'inactive']);

        foreach (['center' => $account->email, 'candidate' => $candidate->email, 'employer' => 'unknown@example.test'] as $role => $email) {
            $this->postJson('/auth/account-code/send', [
                'purpose' => 'reset', 'channel' => 'email', 'role' => $role, 'email' => $email,
            ])->assertOk()->assertJsonStructure(['challenge_id', 'retry_after']);
        }
        $this->assertCount(0, Mail::mailer('array')->getSymfonyTransport()->messages());
    }

    #[DataProvider('roles')]
    public function test_profile_password_change_requires_current_password(string $role, string $destination, string $guard): void
    {
        $account = $this->account($role);
        $url = '/auth/profile-password';
        $this->actingAs($account, $guard)->getJson($url)->assertOk()->assertJsonPath('has_password', true);
        $this->postJson($url.'/code', ['channel' => 'email'])->assertUnprocessable();
        $data = ['password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
        $this->putJson($url, $data + ['current_password' => 'wrong'])->assertJsonPath('code', 'incorrect');
        $this->putJson($url, $data + ['current_password' => 'OldPassword123'])->assertOk();
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('NewPassword123', $account->fresh()->password));
        $this->assertAuthenticatedAs($account, $guard);
    }

    public function test_setup_uses_saved_email_and_requires_valid_otp_and_confirmation(): void
    {
        $account = $this->account('candidate');
        $account->update(['password' => null]);
        $url = '/auth/profile-password';
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($account, 'candidate')->getJson($url)->assertJsonPath('has_password', false);
        $data = ['password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
        $this->putJson($url, $data)->assertJsonPath('code', 'code_expired');
        $this->postJson($url.'/code', ['channel' => 'email', 'email' => 'other@example.com'])->assertOk();
        $code = $this->emailCode($account->email);
        $this->putJson($url, $data + ['code' => '000000'])->assertJsonPath('code', 'wrong_code');
        $this->putJson($url, ['password_confirmation' => 'bad'] + $data)->assertJsonPath('code', 'mismatch');
        $this->assertNull($account->fresh()->password);
        $this->putJson($url, $data + ['code' => $code])->assertOk();
        $this->getJson($url)->assertJsonPath('has_password', true);
        $this->putJson($url, $data + ['code' => $code])->assertJsonPath('code', 'incorrect');
    }

    public function test_test_profile_setup_checks_the_current_delivery_mode(): void
    {
        $account = $this->account('candidate');
        $phone = $account->whatsapp;
        $account->update(['password' => null, 'test_phone' => $phone, 'whatsapp' => '012345678901234']);
        $settings = app(\App\Services\CommunicationSettings::class);
        $settings->save('authentication', ['test_phone_numbers' => [$phone]]);
        $this->mock(WhatsAppOtpSender::class)->shouldNotReceive('send');
        $url = '/auth/profile-password';
        $this->actingAs($account, 'candidate');
        $data = ['password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123', 'code' => '123456'];
        $this->postJson($url.'/code', ['channel' => 'whatsapp'])->assertOk()->assertJsonPath('retry_after', 0);
        $settings->save('authentication', ['test_phone_numbers' => [$phone], 'test_phone_whatsapp_numbers' => [$phone]]);
        $this->putJson($url, $data)->assertJsonPath('code', 'code_expired');
        $settings->save('authentication', ['test_phone_numbers' => [$phone]]);
        $this->postJson($url.'/code', ['channel' => 'whatsapp'])->assertOk()->assertJsonPath('fixed_test_code', true);
        $this->putJson($url, $data)->assertOk();
    }

    public function test_whatsapp_setup_expires_and_resend_is_throttled(): void
    {
        $account = $this->account('candidate');
        $account->update(['password' => null]);
        $url = '/auth/profile-password';
        $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->twice()
            ->withArgs(function ($phone, $purpose, $value) use ($account, &$code) {
                $code = $value;
                return $phone === $account->whatsapp && $purpose === 'setup';
            })->andReturn(1);
        $this->actingAs($account, 'candidate')->postJson($url.'/code', ['channel' => 'whatsapp'])->assertOk();
        $this->postJson($url.'/code', ['channel' => 'whatsapp'])->assertStatus(429);
        $this->travel(6)->minutes();
        $data = ['password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
        $this->putJson($url, $data + ['code' => $code])->assertJsonPath('code', 'code_expired');
        $this->postJson($url.'/code', ['channel' => 'whatsapp'])->assertOk();
        $this->putJson($url, $data + ['code' => $code])->assertOk();
    }

    public function test_password_setup_locks_after_five_incorrect_codes(): void
    {
        $account = $this->account('candidate');
        $account->update(['password' => null]);
        $url = '/auth/profile-password';
        $this->actingAs($account, 'candidate')->postJson($url.'/code', ['channel' => 'email'])->assertOk();
        $code = $this->emailCode($account->email);
        $data = ['password' => 'NewPassword123', 'password_confirmation' => 'NewPassword123'];
        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->putJson($url, $data + ['code' => '000000'])
                ->assertJsonPath('code', $attempt === 5 ? 'code_expired' : 'wrong_code');
        }
        $this->putJson($url, $data + ['code' => $code])->assertJsonPath('code', 'code_expired');
        $this->assertNull($account->fresh()->password);
    }

    private function emailCode(string $address): string
    {
        $mail = Mail::mailer('array')->getSymfonyTransport()->messages()->sole()->getOriginalMessage();
        $this->assertSame($address, $mail->getTo()[0]->getAddress());
        $this->assertSame(1, preg_match('/\b[0-9]{6}\b/', $mail->getTextBody(), $matches));

        $this->assertStringContainsString($matches[0], $mail->getHtmlBody());
        $this->assertStringContainsString('src="cid:', $mail->getHtmlBody());

        return $matches[0];
    }

    private function account(string $role): Candidate|User
    {
        if ($role === 'candidate') {
            return Candidate::create([
                'first_name' => 'Asha', 'last_name' => 'Sharma', 'email' => 'Candidate@example.test', 'whatsapp' => '9876543211',
                'password' => 'OldPassword123', 'profile_status' => 'active', 'gender' => 'Female', 'age' => 24,
                'qualification' => 'ITI', 'state' => 'Rajasthan', 'district' => 'Jaipur', 'current_location' => 'Jaipur',
                'permanent_location' => 'Jaipur', 'preferred_locations' => ['Jaipur'], 'relocation_preference' => 'No',
                'skills' => 'Machine operation', 'experience_type' => 'Fresher', 'expected_monthly_salary' => 15000,
                'availability' => 'Yes', 'preferred_industry' => 'Manufacturing', 'languages' => ['Hindi'], 'training_status' => 'Not enrolled',
            ]);
        }

        $this->seed(PlatformRolesSeeder::class);
        $user = User::factory()->create(['email' => "$role@example.test", 'phone' => '9876543212', 'password' => 'OldPassword123', 'status' => 'active']);
        $key = $role === 'center' ? 'training_partner' : 'employer';
        DB::table('user_roles')->insert(['user_id' => $user->id, 'role_id' => DB::table('roles')->where('key', $key)->value('id')]);
        if ($role === 'employer') {
            $id = DB::table('employers')->insertGetId(['name' => 'Test Company', 'code' => 'TEST', 'status' => 'pending']);
            DB::table('organization_memberships')->insert(['user_id' => $user->id, 'employer_id' => $id, 'membership_role' => 'owner', 'status' => 'active']);
        }

        return $user;
    }
}
