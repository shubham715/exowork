<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class SupportRequestTest extends TestCase
{
    use RefreshDatabase;

    private function fields(): array
    {
        return ['email' => 'reply@example.test', 'subject' => 'Help with hiring', 'message' => 'Please help me update my job.'];
    }

    public function test_guest_cannot_send_support_email(): void
    {
        Mail::fake();
        $this->postJson('/support-api/requests', $this->fields())->assertUnauthorized();
        Mail::assertNothingOutgoing();
    }

    public function test_logged_in_user_emails_admin_with_reply_address(): void
    {
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.admin_notification_email' => 'admin@example.test']);
        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/support-api/requests', $this->fields())->assertOk();
        Mail::assertSent(\App\Mail\SupportRequestMail::class, function ($mail) use ($user) {
            $mail->build();
            return $mail->hasTo('admin@example.test') && $mail->hasReplyTo('reply@example.test')
                && str_contains($mail->body, $user->name) && str_contains($mail->body, $this->fields()['message']);
        });
    }

    public function test_invalid_request_is_rejected(): void
    {
        Mail::fake();
        $this->actingAs(User::factory()->create())->postJson('/support-api/requests', ['email' => 'invalid', 'subject' => "Bad\nsubject", 'message' => ''])
            ->assertUnprocessable()->assertJsonValidationErrors(['email', 'subject', 'message']);
        Mail::assertNothingOutgoing();
    }

    public function test_candidate_can_send_support_email(): void
    {
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.admin_notification_email' => 'admin@example.test']);
        $candidate = \App\Models\Candidate::forceCreate(['candidate_code' => 'SUPPORT-001', 'first_name' => 'Asha', 'last_name' => 'Rao', 'whatsapp' => '9876543222', 'password' => 'test-password', 'profile_status' => 'active', 'gender'=>'Female', 'age'=>24, 'qualification'=>'ITI', 'state'=>'Maharashtra', 'district'=>'Pune', 'current_location'=>'Pune', 'permanent_location'=>'Pune', 'relocation_preference'=>'No', 'skills'=>'Machine operation', 'experience_type'=>'Fresher', 'expected_monthly_salary'=>15000, 'availability'=>'Yes', 'preferred_industry'=>'Manufacturing', 'preferred_locations'=>['Pune'], 'languages'=>['Hindi'], 'whatsapp_consent'=>true, 'terms_accepted_at'=>now(), 'privacy_accepted_at'=>now(), 'training_status'=>'Not enrolled']);
        $this->actingAs($candidate, 'candidate')->postJson('/support-api/requests', $this->fields())->assertOk();
        Mail::assertSent(\App\Mail\SupportRequestMail::class, fn ($mail) => str_contains($mail->body, 'Asha Rao') && str_contains($mail->body, 'SUPPORT-001'));
    }

    public function test_delivery_failure_returns_error(): void
    {
        config(['mail.default' => 'smtp', 'mail.admin_notification_email' => 'admin@example.test']);
        Mail::shouldReceive('to')->once()->andThrow(new \RuntimeException('SMTP unavailable'));
        $this->actingAs(User::factory()->create())->postJson('/support-api/requests', $this->fields())->assertStatus(503);
    }

    public function test_unconfigured_email_does_not_report_success(): void
    {
        Mail::fake();
        config(['mail.admin_notification_email' => '']);
        $this->actingAs(User::factory()->create())->postJson('/support-api/requests', $this->fields())->assertStatus(503);
        Mail::assertNothingOutgoing();
    }
}
