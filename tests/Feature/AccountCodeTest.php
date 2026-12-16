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

    private function emailCode(string $address): string
    {
        $mail = Mail::mailer('array')->getSymfonyTransport()->messages()->sole()->getOriginalMessage();
        $this->assertSame($address, $mail->getTo()[0]->getAddress());
        $this->assertSame(1, preg_match('/\b[0-9]{6}\b/', $mail->getTextBody(), $matches));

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
