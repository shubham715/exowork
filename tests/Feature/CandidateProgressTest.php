<?php

namespace Tests\Feature;

use App\Models\CandidateDraft;
use App\Services\CandidateProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CandidateProgressTest extends TestCase
{
    use RefreshDatabase;

    private function verified(string $phone = '9876500193', string $token = 'proof-one'): static
    {
        Cache::put('registration-proof:'.hash('sha256', $token), ['phone' => $phone, 'role' => 'candidate'], now()->addHours(2));
        return $this->withSession(['registration_verifications' => ['candidate' => $token]]);
    }

    public function test_logout_keeps_progress_and_new_verification_resumes_the_education_screen(): void
    {
        $this->verified()->putJson('/auth/candidate-progress', ['last_step'=>1, 'data'=>[
            'fullName'=>'Synthetic Candidate', 'personalSection'=>'education', 'qualification'=>'Graduate',
        ]])->assertOk();
        $this->assertSame('/register/candidate?step=1&section=education', CandidateProgress::resumeUrl('9876500193'));
        $this->postJson('/auth/logout')->assertOk();
        $this->assertNull(Cache::get('registration-proof:'.hash('sha256','proof-one')));
        $this->getJson('/auth/candidate-progress')->assertUnauthorized();
        $this->assertDatabaseCount('candidate_drafts',1);
        $this->verified('9876500193','new-login-proof')->getJson('/auth/candidate-progress')
            ->assertOk()->assertJsonPath('draft.last_step',1)->assertJsonPath('draft.data.personalSection','education')
            ->assertJsonPath('draft.data.fullName','Synthetic Candidate');
    }

    public function test_progress_requires_verified_mobile_and_does_not_trust_a_submitted_phone(): void
    {
        $this->getJson('/auth/candidate-progress')->assertUnauthorized();
        $this->verified()->putJson('/auth/candidate-progress', ['last_step' => 3, 'data' => ['fullName' => 'Asha Devi', 'whatsapp' => '9999999999']])->assertOk();
        $this->getJson('/auth/candidate-progress')->assertJsonPath('draft.data.whatsapp', '9876500193')->assertJsonPath('draft.last_step', 3);
        $this->verified('9876500194', 'proof-two')->getJson('/auth/candidate-progress')->assertJsonPath('draft', null);
    }

    public function test_new_verified_session_resumes_encrypted_fields_and_exact_step_without_reusing_consent(): void
    {
        $this->verified()->putJson('/auth/candidate-progress', ['last_step' => 4, 'data' => ['fullName' => 'Asha Devi', 'aadhaar' => '123412341234', 'industry' => 'Manufacturing', 'education' => ['institution' => 'Test College', 'course' => 'BSc', 'completionYear' => '2026'], 'password' => 'secret', 'terms' => true, 'privacy' => true]])->assertOk();
        $raw = DB::table('candidate_drafts')->first();
        $this->assertStringNotContainsString('Asha', $raw->payload);
        $this->assertStringNotContainsString('123412341234', $raw->payload);
        $this->assertStringNotContainsString('9876500193', $raw->phone_hash);
        $this->verified('9876500193', 'new-session-proof')->getJson('/auth/candidate-progress')
            ->assertJsonPath('draft.last_step', 4)->assertJsonPath('draft.data.fullName', 'Asha Devi')
            ->assertJsonPath('draft.data.education.course', 'BSc')->assertJsonPath('draft.data.aadhaar', '123412341234')->assertJsonMissingPath('draft.data.password')
            ->assertJsonMissingPath('draft.data.terms')->assertJsonMissingPath('draft.data.privacy');
        $this->assertSame(1, CandidateDraft::count());
    }

    public function test_invitation_progress_resumes_with_the_same_invitation_and_is_isolated(): void
    {
        $this->verified()->putJson('/auth/candidate-progress', ['invite_token' => 'test-invitation', 'last_step' => 2, 'data' => ['fullName' => 'Asha']])->assertOk();
        $this->assertSame('/register/candidate?invite=test-invitation&step=2', CandidateProgress::resumeUrl('9876500193'));
        $this->getJson('/auth/registration-session?role=candidate')->assertJsonPath('proof.registration_url', '/register/candidate?invite=test-invitation&step=2');
        $this->getJson('/auth/candidate-progress')->assertJsonPath('draft', null);
        $this->getJson('/auth/candidate-progress?invite_token=test-invitation')->assertJsonPath('draft.last_step', 2)->assertJsonMissingPath('draft.data._invite_token');
    }

    public function test_expired_proof_cannot_read_saved_progress_and_expired_drafts_are_not_restored(): void
    {
        $this->verified()->putJson('/auth/candidate-progress', ['last_step' => 2, 'data' => ['fullName' => 'Asha']])->assertOk();
        Cache::forget('registration-proof:'.hash('sha256', 'proof-one'));
        $this->getJson('/auth/candidate-progress')->assertUnauthorized();
        CandidateDraft::query()->update(['expires_at' => now()->subDay()]);
        $this->verified()->getJson('/auth/candidate-progress')->assertJsonPath('draft', null);
    }

    public function test_photo_is_resized_and_restored_after_a_new_verified_session(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $response = $this->verified()->post('/auth/candidate-progress/photo', [
            'photo' => \Illuminate\Http\UploadedFile::fake()->image('private-camera-name.png', 900, 600),
            'name' => 'Asha Devi',
        ])->assertOk();
        $url = $response->json('photo_url');
        $draft = CandidateDraft::firstOrFail();
        $bytes = \Illuminate\Support\Facades\Storage::get($draft->photo_path);
        $image = getimagesizefromstring($bytes);
        $this->assertSame([320, 320], [$image[0], $image[1]]);
        $this->assertSame('image/jpeg', $image['mime']);
        $this->assertStringNotContainsString('private-camera-name', $draft->photo_path);
        $this->verified('9876500193', 'new-proof')->getJson('/auth/candidate-progress')->assertJsonPath('draft.photo_url', $url);
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->verified('9876500194', 'other-proof')->get($url)->assertNotFound();
        $this->verified('9876500193', 'final-proof')->deleteJson('/auth/candidate-progress/photo')->assertOk()->assertJsonPath('photo_url', null);
        \Illuminate\Support\Facades\Storage::assertMissing($draft->photo_path);
    }

    public function test_photo_cannot_be_uploaded_without_verification_or_with_an_invalid_file(): void
    {
        $this->postJson('/auth/candidate-progress/photo')->assertUnauthorized();
        $this->verified()->post('/auth/candidate-progress/photo', ['photo' => \Illuminate\Http\UploadedFile::fake()->create('not-an-image.txt', 10)], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('photo');
    }
}
