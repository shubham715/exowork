<?php

namespace Tests\Feature;

use App\Mail\AdminEventMail;
use App\Models\Candidate;
use App\Models\CandidateDraft;
use Database\Seeders\CandidateMasterDataSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class CandidateRegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app(\App\Services\CommunicationSettings::class)->save('authentication', ['registration_enabled' => false]);
        $this->seed(CandidateMasterDataSeeder::class);
    }

    public function test_candidate_demo_restarts_after_logout_with_the_same_phone_and_email(): void
    {
        $this->app->instance('env', 'local');
        config(['app.url' => 'http://localhost']);
        $this->withoutMiddleware(\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class);
        $this->withCredentials();
        $phone = $this->validPayload()['whatsapp'];
        app(\App\Services\CommunicationSettings::class)->save('authentication', ['test_phone_numbers' => [$phone]]);
        $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldNotReceive('send');

        foreach (['Asha', 'Diya'] as $name) {
            $this->travel(61)->seconds();
            $challenge = $this->postJson('/auth/otp/send', ['phone' => $phone, 'role' => 'candidate', 'purpose' => 'login'])
                ->assertOk()->json('challenge_id');
            $this->withCookie(config('session.cookie'), session()->getId());
            $token = $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => '123456'])
                ->assertOk()->assertJsonPath('phone', $phone)->json('verification_token');
            $this->getJson('/auth/candidate-progress')->assertOk()->assertJsonPath('draft', null);
            $this->putJson('/auth/candidate-progress', ['data' => ['firstName' => $name], 'last_step' => 2])
                ->assertOk()->assertJsonPath('draft.data.whatsapp', $phone);
            $this->getJson('/auth/registration-session?role=candidate')
                ->assertOk()->assertJsonPath('proof.registration_url', '/register/candidate?step=2');
            $this->postJson('/api/candidates', array_replace($this->validPayload(), [
                'first_name' => $name, 'email' => 'demo@example.test', 'aadhaar_number' => null,
                'verification_token' => $token,
            ]))->assertCreated();
            $this->withCookie(config('session.cookie'), session()->getId());
            $this->assertAuthenticated('candidate');
            $this->postJson('/auth/logout')->assertOk();
            $this->assertDatabaseMissing('candidates', ['email' => 'demo@example.test']);
        }

        $this->assertDatabaseMissing('candidates', ['test_phone' => $phone]);
        $this->assertDatabaseMissing('candidates', ['whatsapp' => $phone]);
        $this->assertDatabaseCount('candidate_drafts', 0);
        $this->travel(61)->seconds();
        $challenge = $this->postJson('/auth/otp/send', ['phone' => $phone, 'role' => 'candidate', 'purpose' => 'login'])
            ->assertOk()->json('challenge_id');
        $this->withCookie(config('session.cookie'), session()->getId());
        $this->postJson('/auth/otp/verify', ['challenge_id' => $challenge, 'code' => '123456'])
            ->assertOk()->assertJsonStructure(['verification_token', 'registration_url']);
        $this->assertGuest('candidate');
    }

    public function test_registration_stores_coordinates(): void
    {
        $payload = array_merge($this->validPayload(), ['latitude' => 26.9124, 'longitude' => 75.7873, 'google_place_id' => 'example-place', 'location_source' => 'google_places', 'relocation_preference' => 'Yes - within state', 'preferred_locations' => ['Jaipur, Rajasthan', 'Ajmer, Rajasthan']]);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertEquals(26.9124, $candidate->latitude);
        $this->assertEquals(75.7873, $candidate->longitude);
        $this->assertCount(2, $candidate->preferred_locations);
    }

    public function test_registration_rejects_invalid_or_incomplete_coordinates(): void
    {
        $this->postJson('/api/candidates', array_merge($this->validPayload(), ['latitude' => 91, 'longitude' => 181]))->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'longitude']);
        $this->postJson('/api/candidates', array_merge($this->validPayload(), ['latitude' => 26]))->assertUnprocessable()->assertJsonValidationErrors(['longitude']);
    }

    public function test_no_relocation_uses_current_district_instead_of_other_preferences(): void
    {
        $payload = array_merge($this->validPayload(), ['relocation_preference' => 'No', 'preferred_locations' => ['Central, Delhi']]);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertSame([$payload['district'].', '.$payload['state']], Candidate::firstOrFail()->preferred_locations);
    }

    public function test_within_district_relocation_uses_only_current_district(): void
    {
        $payload = array_merge($this->validPayload(), ['relocation_preference' => 'Yes - within district', 'preferred_locations' => ['Central, Delhi']]);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertSame([$payload['district'].', '.$payload['state']], Candidate::firstOrFail()->preferred_locations);
    }

    public function test_within_state_relocation_rejects_other_states(): void
    {
        $payload = array_merge($this->validPayload(), ['relocation_preference' => 'Yes - within state', 'preferred_locations' => ['Central, Delhi']]);
        $this->postJson('/api/candidates', $payload)->assertUnprocessable()->assertJsonValidationErrors(['preferred_locations.0']);
    }

    public function test_optional_recent_work_is_saved_for_resume(): void
    {
        $payload = array_merge($this->validPayload(), ['experience_type' => 'Experienced',
            'experience_level_option_id' => DB::table('master_options')->where('type', 'experience_level')->where('name', 'Experienced')->value('id'),
            'experience_details' => '', 'recent_company' => 'Example Industries', 'work_started_month' => '2024-03']);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('Example Industries', $candidate->recent_company);
        $this->assertSame('2024-03', $candidate->work_started_month);
        $html = app(\App\Services\CandidateResume::class)->html($candidate);
        $this->assertStringContainsString('Example Industries', $html);
        $this->assertStringContainsString('Mar 2024', $html);
    }

    public function test_recent_work_month_cannot_be_in_the_future(): void
    {
        $this->postJson('/api/candidates', array_merge($this->validPayload(), ['work_started_month' => now()->addYear()->format('Y-m')]))
            ->assertUnprocessable()->assertJsonValidationErrors(['work_started_month']);
    }

    public function test_all_industries_allows_skills_from_different_industries(): void
    {
        $payload = array_merge($this->validPayload(), ['preferred_industry' => 'All industries',
            'industry_option_id' => DB::table('master_options')->where('type', 'industry')->where('slug', 'all-industries')->value('id'),
            'skill_option_ids' => DB::table('master_options')->where('type', 'skill')->whereIn('name', ['Welding', 'Teaching'])->pluck('id')->all()]);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('All industries', $candidate->preferred_industry);
        $this->assertStringContainsString('Welding', $candidate->skills);
        $this->assertStringContainsString('Teaching', $candidate->skills);
    }

    public function test_candidate_can_register_with_one_full_name_field(): void
    {
        $payload = $this->validPayload();
        unset($payload['first_name'], $payload['last_name']);
        $payload['full_name'] = '  Asha   Devi Sharma  ';
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('Asha', $candidate->first_name);
        $this->assertSame('Devi Sharma', $candidate->last_name);
    }

    public function test_candidate_can_register_with_a_single_word_name(): void
    {
        $payload = $this->validPayload();
        unset($payload['first_name'], $payload['last_name']);
        $payload['full_name'] = 'Asha';
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('Asha', $candidate->first_name);
        $this->assertSame('', $candidate->last_name);
    }

    public function test_fresher_registration_needs_no_salary_and_defaults_to_available(): void
    {
        $payload = $this->validPayload();
        unset($payload['expected_monthly_salary'], $payload['availability']);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertNull($candidate->expected_monthly_salary);
        $this->assertSame('Yes', $candidate->availability);
    }

    public function test_experienced_candidate_can_skip_expected_salary(): void
    {
        $payload = $this->validPayload();
        $payload['experience_type'] = 'Experienced';
        $payload['experience_level_option_id'] = DB::table('master_options')->where('type', 'experience_level')->where('slug', 'experienced')->value('id');
        $payload['experience_details'] = 'Worked as an operator.';
        unset($payload['expected_monthly_salary']);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertNull(Candidate::firstOrFail()->expected_monthly_salary);
    }

    public function test_degree_education_is_saved_and_used_in_the_generated_resume(): void
    {
        $payload = $this->validPayload();
        $payload['qualification'] = 'Graduate';
        $payload['qualification_option_id'] = DB::table('master_options')->where('type', 'qualification')->where('slug', 'graduate')->value('id');
        $payload['education_details'] = ['institution' => 'Test College', 'course' => 'BSc', 'specialization' => 'Computer science', 'completionMonth' => 'June', 'completionYear' => '2026', 'medium' => 'English'];
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('Test College', $candidate->education_details['institution']);
        $this->getJson('/candidate-api/profile/details')->assertOk()->assertJsonPath('candidate.education_details.course', 'BSc');
        $html = app(\App\Services\CandidateResume::class)->html($candidate);
        foreach (['Test College', 'BSc', 'Computer science', 'June 2026', 'English'] as $detail) $this->assertStringContainsString($detail, $html);
    }

    public function test_education_validation_depends_on_the_master_qualification(): void
    {
        $payload = $this->validPayload();
        $payload['qualification'] = '10th pass';
        $payload['qualification_option_id'] = DB::table('master_options')->where('type', 'qualification')->where('slug', '10th-pass')->value('id');
        $payload['education_details'] = ['institution' => 'Test School', 'course' => 'BSc', 'completionYear' => '2020'];

        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertArrayNotHasKey('course', Candidate::firstOrFail()->education_details);
    }

    public function test_rajasthan_diploma_board_is_saved_for_the_resume(): void
    {
        $payload = $this->validPayload();
        $payload['qualification'] = 'Diploma';
        $payload['qualification_option_id'] = DB::table('master_options')->where('type', 'qualification')->where('slug', 'diploma')->value('id');
        $payload['education_details'] = ['institution' => 'Test Polytechnic', 'course' => 'Mechanical engineering', 'board' => 'BTER (Board of Technical Education Rajasthan)', 'completionYear' => '2025', 'medium' => 'Hindi'];
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame($payload['education_details']['board'], $candidate->education_details['board']);
        $this->assertStringContainsString('BTER (Board of Technical Education Rajasthan)', app(\App\Services\CandidateResume::class)->html($candidate));
    }

    public function test_saved_draft_photo_becomes_an_identity_named_profile_thumbnail(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $payload = $this->validPayload();
        $token = 'photo-proof';
        \Illuminate\Support\Facades\Cache::put('registration-proof:'.hash('sha256', $token), ['phone' => $payload['whatsapp'], 'role' => 'candidate'], now()->addHours(2));
        $this->withSession(['registration_verifications' => ['candidate' => $token]])->post('/auth/candidate-progress/photo', ['photo' => \Illuminate\Http\UploadedFile::fake()->image('original-camera-name.jpg', 800, 1200), 'name' => $payload['first_name']])->assertOk();
        $draftPath = CandidateDraft::firstOrFail()->photo_path;
        $payload['verification_token'] = $token;
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertStringContainsString($candidate->candidate_code, $candidate->photo_path);
        $this->assertStringContainsString(\Illuminate\Support\Str::slug($candidate->first_name.' '.$candidate->last_name), $candidate->photo_path);
        $image = getimagesizefromstring(\Illuminate\Support\Facades\Storage::get($candidate->photo_path));
        $this->assertSame([320, 320], [$image[0], $image[1]]);
        $document = DB::table('candidate_documents')->where('candidate_id', $candidate->id)->where('type', 'photo')->first();
        $this->assertSame(basename($candidate->photo_path), $document->original_name);
        $this->assertSame('image/jpeg', $document->mime_type);
        \Illuminate\Support\Facades\Storage::assertMissing($draftPath);
        $this->assertSame(0, CandidateDraft::count());
        $this->getJson('/candidate-api/profile/details')->assertOk()->assertJsonPath('candidate.photo_url', '/candidate-api/profile/photo');
        $this->get('/candidate-api/profile/photo')->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    }

    public function test_job_preferences_can_be_saved_without_preferred_locations(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $section = ['section' => 'job-preferences'];
        $this->patchJson('/candidate-api/profile', $section + ['expected_monthly_salary' => 16000])
            ->assertOk()->assertJsonPath('candidate.preferred_locations', ['Jaipur, Rajasthan']);
        $this->patchJson('/candidate-api/profile', $section + ['preferred_locations' => []])
            ->assertOk()->assertJsonPath('candidate.preferred_locations', []);
        $this->patchJson('/candidate-api/profile', $section + ['expected_monthly_salary' => 18000])
            ->assertOk()->assertJsonPath('candidate.expected_monthly_salary', 18000)
            ->assertJsonPath('candidate.preferred_locations', []);
        $this->patchJson('/candidate-api/profile', $section + ['relocation_preference' => 'Yes - within state'])
            ->assertOk()->assertJsonPath('candidate.relocation_preference', 'Yes - within state')
            ->assertJsonPath('candidate.expected_monthly_salary', 18000)
            ->assertJsonPath('candidate.preferred_locations', []);
    }

    public function test_experienced_candidate_can_save_locations_without_relocation_or_salary(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $candidate = Candidate::firstOrFail();
        $candidate->update(['experience_type' => 'Experienced', 'expected_monthly_salary' => 15000]);
        $this->actingAs($candidate->refresh(), 'candidate');
        $job = ['section' => 'job-preferences', 'preferred_locations' => ['Lucknow, Uttar Pradesh']];
        $this->patchJson('/candidate-api/profile', $job)->assertOk()
            ->assertJsonPath('candidate.relocation_preference', 'No')
            ->assertJsonPath('candidate.expected_monthly_salary', 15000);
        $this->patchJson('/candidate-api/profile', $job + [
            'relocation_preference' => '', 'expected_monthly_salary' => null,
        ])->assertOk();
        $this->assertSame('', $candidate->refresh()->relocation_preference);
        $this->assertNull($candidate->expected_monthly_salary);
        $this->assertSame($job['preferred_locations'], $candidate->preferred_locations);
        $this->patchJson('/candidate-api/profile', $job + ['expected_monthly_salary' => -1])
            ->assertJsonValidationErrors('expected_monthly_salary');
    }

    public function test_candidate_can_change_availability_and_select_only_known_job_locations(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $this->patchJson('/candidate-api/profile', ['section' => 'availability', 'availability' => 'No'])
            ->assertOk()->assertJsonPath('availability', 'No');
        $job = ['section' => 'job-preferences', 'relocation_preference' => 'No', 'expected_monthly_salary' => 12000];
        $this->patchJson('/candidate-api/profile', $job + ['preferred_locations' => ['Anything']])
            ->assertJsonValidationErrors('preferred_locations.0');
        $this->patchJson('/candidate-api/profile', $job + ['preferred_locations' => ['Jaipur, Rajasthan', 'Lucknow, Uttar Pradesh']])
            ->assertOk()->assertJsonPath('candidate.preferred_locations.1', 'Lucknow, Uttar Pradesh')
            ->assertJsonPath('candidate.availability', 'No');
        $this->patchJson('/candidate-api/profile', ['section' => 'availability', 'availability' => 'Yes'])
            ->assertOk()->assertJsonPath('availability', 'Yes');
    }

    public function test_candidate_can_add_and_replace_a_private_profile_photo_without_changing_consent(): void
    {
        $disk = \Illuminate\Support\Facades\Storage::fake('local');
        $this->postJson('/api/candidates', ['photo_consent' => false] + $this->validPayload())->assertCreated();
        $candidate = Candidate::firstOrFail();
        $endpoint = '/candidate-api/profile/photo';
        $this->getJson('/candidate-api/profile')->assertJsonPath('candidate.photo_url', null);
        $upload = fn ($photo) => $this->post($endpoint, ['photo' => $photo], ['Accept' => 'application/json']);
        $files = \Illuminate\Http\UploadedFile::fake();
        $url = $upload($files->image('portrait.png', 480, 640))->assertOk()->json('photo_url');
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->getJson('/candidate-api/profile')->assertJsonPath('candidate.photo_url', $endpoint);
        $original = $candidate->refresh()->photo_path;
        $upload($files->create('wrong.pdf', 20))->assertJsonValidationErrors('photo');
        $upload($files->image('large.jpg')->size(3073))->assertJsonValidationErrors('photo');
        $disk->assertExists($original);
        $next = $upload($files->image('new.jpg'))->assertOk()->json('photo_url');
        $this->assertNotSame($url, $next);
        $disk->assertMissing($original);
        $disk->assertExists($candidate->refresh()->photo_path);
        $this->assertFalse($candidate->photo_consent);
        $this->getJson('/candidate-api/profile/details')->assertJsonPath('candidate.photo_added', true);
    }

    public function test_uploaded_photo_is_also_saved_as_a_small_identity_named_image(): void
    {
        \Illuminate\Support\Facades\Storage::fake('local');
        $payload = $this->validPayload();
        $payload['photo'] = \Illuminate\Http\UploadedFile::fake()->image('original-upload.png', 640, 480);
        $this->post('/api/candidates', $payload, ['Accept' => 'application/json'])->assertCreated();
        $candidate = Candidate::firstOrFail();
        $image = getimagesizefromstring(\Illuminate\Support\Facades\Storage::get($candidate->photo_path));
        $this->assertSame([320, 320], [$image[0], $image[1]]);
        $this->assertStringNotContainsString('original-upload', $candidate->photo_path);
        $this->assertSame('image/jpeg', $image['mime']);
    }

    public function test_public_registration_ignores_forged_training_details_without_invite(): void
    {
        $payload = array_merge($this->validPayload(), ['training_status' => 'Completed', 'training_center' => 'Forged', 'training_partner' => 'Forged', 'batch_code' => 'Forged', 'training_center_id' => 999, 'training_partner_id' => 999, 'training_batch_id' => 999]);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('Not enrolled', $candidate->training_status);
        foreach (['training_center', 'training_partner', 'batch_code', 'batch_end_date', 'training_center_id', 'training_partner_id', 'training_batch_id'] as $field) $this->assertNull($candidate->$field);
    }

    public function test_candidate_can_register_without_password_and_age_is_derived(): void
    {
        $payload = $this->validPayload();
        unset($payload['password'], $payload['password_confirmation']);
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertNull(Candidate::firstOrFail()->password);
        $this->assertAuthenticatedAs(Candidate::firstOrFail(), 'candidate');
        $this->assertSame(24, (int) Candidate::firstOrFail()->age);
    }

    public function test_verified_registration_starts_a_candidate_session_without_a_separate_login(): void
    {
        app(\App\Services\CommunicationSettings::class)->save('authentication', ['registration_enabled' => true]);
        $payload = $this->validPayload();
        unset($payload['password'], $payload['password_confirmation']);
        $payload['verification_token'] = str_repeat('a', 64);
        Cache::put('registration-proof:'.hash('sha256', $payload['verification_token']), [
            'phone' => $payload['whatsapp'],
            'role' => 'candidate',
        ], now()->addMinute());

        $cookieName = config('session.cookie');
        $guest = $this->withCredentials()->getJson('/auth/csrf-token')->assertOk();
        $guestSession = $guest->getCookie($cookieName)->getValue();

        $registration = $this->withCookie($cookieName, $guestSession)
            ->postJson('/api/candidates', $payload)->assertCreated();
        $candidateSession = $registration->getCookie($cookieName)->getValue();
        $csrfToken = $registration->json('csrf_token');
        $this->assertNotSame($guestSession, $candidateSession);
        $this->assertNotEmpty($csrfToken);
        $this->assertNotSame($guest->json('csrf_token'), $csrfToken);

        app('session')->driver()->flush();
        Auth::forgetGuards();
        $this->withCookie($cookieName, $candidateSession)
            ->getJson('/candidate-api/profile')->assertOk()
            ->assertJsonPath('candidate.candidate_code', $registration->json('candidate.candidate_code'));
        $this->getJson('/auth/csrf-token')->assertJsonPath('csrf_token', $csrfToken);
    }

    public function test_selected_candidate_skills_are_saved_using_master_names(): void
    {
        $payload = $this->validPayload();
        $payload['skill_option_ids'] = [DB::table('master_options')->where('type','skill')->where('slug','machine-operation')->value('id')];
        $payload['skills'] = 'Tampered text';
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $this->assertSame('Machine operation', Candidate::firstOrFail()->skills);
        $this->getJson('/auth/registration-session?role=candidate')->assertOk()->assertJsonPath('proof',null);
    }

    public function test_candidate_registration_is_validated_and_persisted_securely(): void
    {
        Mail::fake();
        config(['mail.admin_notification_email' => 'admin@example.test', 'app.url' => 'https://platform.example.test']);
        $response = $this->postJson('/api/candidates', $this->validPayload());

        Mail::assertSent(AdminEventMail::class, function (AdminEventMail $mail) {
            $mail->assertHasTo('admin@example.test')
                ->assertSeeInHtml('https://platform.example.test/admin/candidates/EXO-CAN-000001')
                ->assertDontSeeInHtml('123412341234');

            return true;
        });

        $response->assertCreated()
            ->assertJsonPath('candidate.candidate_code', 'EXO-CAN-000001')
            ->assertJsonMissingPath('candidate.password')
            ->assertJsonMissingPath('candidate.aadhaar_number');

        $candidate = Candidate::firstOrFail();
        $this->assertTrue(Hash::check('SecurePass123', $candidate->password));
        $this->assertSame('123412341234', $candidate->aadhaar_number);
        $this->assertNotSame('123412341234', $candidate->getRawOriginal('aadhaar_number'));
        $this->assertNotNull($candidate->terms_accepted_at);
    }

    public function test_new_candidate_is_visible_in_admin_and_notification_read_state_is_private(): void
    {
        $this->seed(\Database\Seeders\PlatformRolesSeeder::class);
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $admin = \App\Models\User::factory()->create();
        DB::table('user_roles')->insert(['user_id' => $admin->id, 'role_id' => DB::table('roles')->where('key', 'admin')->value('id')]);
        $this->actingAs($admin->fresh())->getJson('/admin-api/candidates')->assertOk()->assertJsonPath('data.0.candidate_code', 'EXO-CAN-000001');
        $item = $this->getJson('/admin-api/review-notifications')->assertOk()->assertJsonPath('unread_count', 1)->assertJsonPath('items.0.kind', 'candidates')->assertJsonPath('items.0.url', '/admin/candidates/EXO-CAN-000001')->json('items.0');
        $this->postJson('/admin-api/review-notifications/read', ['items' => [$item]])->assertOk()->assertJsonPath('unread_count', 0)->assertJsonCount(0, 'items');
        DB::table('candidates')->update(['updated_at' => now()->addMinute()]);
        $this->getJson('/admin-api/review-notifications')->assertJsonPath('unread_count', 0);
        $employer = \App\Models\User::factory()->create();
        DB::table('user_roles')->insert(['user_id' => $employer->id, 'role_id' => DB::table('roles')->where('key', 'employer')->value('id')]);
        $this->actingAs($employer)->getJson('/admin-api/review-notifications')->assertForbidden();
    }

    public function test_candidate_number_cannot_request_another_registration_otp(): void
    {
        $payload = $this->validPayload();
        $this->postJson('/api/candidates', $payload)->assertCreated();
        app(\App\Services\CommunicationSettings::class)->save('authentication', ['registration_enabled' => true]);
        $this->mock(\App\Services\WhatsAppOtpSender::class)->shouldNotReceive('send');

        foreach (['candidate', 'employer', 'center'] as $role) {
            $this->postJson('/auth/otp/send', ['phone' => $payload['whatsapp'], 'role' => $role, 'purpose' => 'registration'])
                ->assertUnprocessable()->assertJsonPath('code', 'PHONE_ALREADY_REGISTERED')->assertJsonMissingPath('challenge_id');
        }
    }

    public function test_duplicate_mobile_and_missing_consent_are_rejected(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();

        $payload = $this->validPayload();
        $payload['privacy_accepted'] = false;

        $this->postJson('/api/candidates', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['whatsapp', 'privacy_accepted']);
    }

    public function test_other_district_is_saved_under_selected_state(): void
    {
        $payload = $this->validPayload();
        $payload['district'] = 'New District';
        $payload['district_id'] = null;
        $payload['district_is_custom'] = true;

        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('New District', $candidate->district);
        $this->assertNull($candidate->district_id);
        $this->assertTrue((bool) $candidate->district_is_custom);
        $this->assertNotNull($candidate->state_id);
    }

    public function test_district_from_another_state_is_rejected(): void
    {
        $payload = $this->validPayload();
        $payload['district_id'] = DB::table('districts')->where('slug', 'lucknow')->value('id');

        $this->postJson('/api/candidates', $payload)->assertUnprocessable()->assertJsonValidationErrors('district_id');
    }

    public function test_safe_draft_can_be_saved_restored_and_removed_after_registration(): void
    {
        $draftResponse = $this->postJson('/api/candidate-drafts', [
            'last_step' => 2,
            'registration_source' => 'public',
            'data' => [
                'firstName' => 'Asha',
                'whatsapp' => '9876543211',
                'district' => 'Jaipur',
                'password' => 'must-not-be-saved',
                'aadhaar' => 'must-not-be-saved',
            ],
        ])->assertCreated();

        $token = $draftResponse->json('draft.token');
        $this->assertSame(64, strlen($token));
        $this->assertArrayNotHasKey('password', CandidateDraft::firstOrFail()->payload);
        $this->assertArrayNotHasKey('aadhaar', CandidateDraft::firstOrFail()->payload);

        $this->getJson("/api/candidate-drafts/{$token}")
            ->assertOk()
            ->assertJsonPath('draft.data.firstName', 'Asha')
            ->assertJsonPath('draft.last_step', 2);

        $payload = $this->validPayload();
        $payload['draft_token'] = $token;
        $this->postJson('/api/candidates', $payload)->assertCreated();

        $this->assertDatabaseCount('candidate_drafts', 0);
        $this->getJson("/api/candidate-drafts/{$token}")->assertNotFound();
    }

    public function test_manual_state_and_district_are_saved_as_searchable_names(): void
    {
        $payload = $this->validPayload();
        $payload['state'] = 'New Region';
        $payload['state_id'] = null;
        $payload['district'] = '  New   District  ';
        $payload['district_id'] = null;
        $payload['district_is_custom'] = true;
        $this->postJson('/api/candidates', $payload)->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertSame('New Region', $candidate->state);
        $this->assertSame('New District', $candidate->district);
        $this->assertNull($candidate->state_id);
        $this->assertNull($candidate->district_id);
        $this->assertTrue((bool) $candidate->district_is_custom);
        $this->assertSame(1, Candidate::where('district', 'like', '%District%')->count());
    }

    public function test_personal_details_can_update_email_without_replacing_other_profile_fields(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->patchJson('/candidate-api/profile', ['section' => 'personal', 'email' => 'invalid'])
            ->assertJsonValidationErrors('email');
        $this->patchJson('/candidate-api/profile', [
            'section' => 'personal', 'email' => 'new@example.com', 'whatsapp' => '9000000000', 'skills' => 'ignored',
        ])->assertOk()->assertJsonPath('candidate.email', 'new@example.com')
            ->assertJsonPath('candidate.whatsapp', $candidate->whatsapp);
        $this->assertSame($candidate->skills, $candidate->fresh()->skills);
        $this->getJson('/candidate-api/profile/details')->assertJsonPath('candidate.email', 'new@example.com');
    }

    public function test_profile_updates_registration_details_and_derives_age(): void
    {
        $this->postJson('/api/candidates', $this->validPayload())->assertCreated();
        $candidate = Candidate::firstOrFail();
        $profile = $this->getJson('/candidate-api/profile/details')->assertOk()->json('candidate');
        $profile['language_option_ids'] = $this->validPayload()['language_option_ids'];
        $profile['date_of_birth'] = now()->subYears(25)->toDateString();
        $profile['age'] = 19;
        $profile['last_name'] = '';
        $profile['recent_company'] = 'Updated Company';
        $profile['work_started_month'] = '2023-04';
        $profile['education_details'] = ['institution' => 'Updated Institute', 'course' => 'Electrician', 'completionYear' => '2020', 'unrelated' => 'discard'];
        $this->patchJson('/candidate-api/profile', $profile)->assertOk()
            ->assertJsonPath('candidate.age', 25)
            ->assertJsonPath('candidate.recent_company', 'Updated Company')
            ->assertJsonPath('candidate.education_details.institution', 'Updated Institute');
        $this->assertArrayNotHasKey('unrelated', $candidate->fresh()->education_details);
        $profile['work_started_month'] = now()->addYear()->format('Y-m');
        $this->patchJson('/candidate-api/profile', $profile)->assertUnprocessable()->assertJsonValidationErrors('work_started_month');
    }

    public function test_education_can_be_saved_independently_after_skipping_registration_details(): void
    {
        $payload = \Illuminate\Support\Arr::only($this->validPayload(), [
            'whatsapp', 'location_consent', 'photo_consent', 'call_consent', 'sms_consent',
            'whatsapp_consent', 'email_consent', 'terms_accepted', 'privacy_accepted', 'registration_source',
        ]);
        $this->postJson('/api/candidates', $payload + ['full_name' => ''])->assertCreated();
        $id = DB::table('master_options')->where('type', 'qualification')->where('slug', '10th-pass')->value('id');
        $update = ['section' => 'education', 'qualification_option_id' => $id,
            'education_details' => ['institution' => 'Example School', 'completionYear' => '2021', 'course' => 'BA'],
            'qualification' => 'Graduate', 'skills' => 'Unrelated'];
        $this->patchJson('/candidate-api/profile', $update)->assertOk()
            ->assertJsonPath('candidate.qualification', '10th pass')
            ->assertJsonPath('candidate.education_details.institution', 'Example School')
            ->assertJsonMissingPath('candidate.education_details.course');
        $this->assertSame('', Candidate::firstOrFail()->skills);
        $this->patchJson('/candidate-api/profile', ['qualification_option_id' => 0] + $update)
            ->assertUnprocessable()->assertJsonValidationErrors('qualification_option_id');
        $update['education_details']['institution'] = str_repeat('x', 201);
        $this->patchJson('/candidate-api/profile', $update)->assertUnprocessable()
            ->assertJsonValidationErrors('education_details.institution');
        $this->assertSame('2021', Candidate::firstOrFail()->education_details['completionYear']);
        $this->assertStringContainsString('Example School', app(\App\Services\CandidateResume::class)->html(Candidate::firstOrFail()));
    }

    public function test_profile_sections_save_independently_without_replacing_other_fields(): void
    {
        $data = $this->validPayload();
        $this->postJson('/api/candidates', \Illuminate\Support\Arr::only($data, [
            'whatsapp', 'location_consent', 'photo_consent', 'call_consent', 'sms_consent',
            'whatsapp_consent', 'email_consent', 'terms_accepted', 'privacy_accepted', 'registration_source',
        ]))->assertCreated();
        $url = '/candidate-api/profile';
        $this->patchJson($url, ['section' => 'personal', 'email' => 'profile@example.org'])->assertOk();
        $this->patchJson($url, ['section' => 'job-preferences', 'expected_monthly_salary' => 16000])->assertOk();
        $this->patchJson($url, ['section' => 'my-locations', 'location_source' => 'manual', 'location_consent' => true]
            + \Illuminate\Support\Arr::only($data, ['state_id', 'district_id', 'district_is_custom', 'district', 'current_location', 'permanent_location']))
            ->assertOk()->assertJsonPath('candidate.state', 'Rajasthan')->assertJsonPath('candidate.district', 'Jaipur');
        $this->patchJson($url, ['section' => 'skills-languages', 'language_option_ids' => $data['language_option_ids']])
            ->assertOk()->assertJsonPath('candidate.languages', ['Hindi']);
        $link = DB::table('industry_skills')->first();
        $this->patchJson($url, ['section' => 'skills-languages', 'industry_option_id' => $link->industry_option_id,
            'skill_option_ids' => [$link->skill_option_id]])->assertOk()
            ->assertJsonPath('candidate.skills', DB::table('master_options')->where('id', $link->skill_option_id)->value('name'));
        $experienced = DB::table('master_options')->where('type', 'experience_level')->where('slug', 'experienced')->value('id');
        $this->patchJson($url, ['section' => 'work-experience', 'experience_level_option_id' => $experienced,
            'recent_company' => 'Example', 'work_started_month' => '2020-03', 'email' => 'ignored@example.org'])
            ->assertOk()->assertJsonPath('candidate.experience_type', 'Experienced');
        $this->patchJson($url, ['section' => 'privacy-communication', 'sms_consent' => false, 'location_consent' => false])
            ->assertOk()->assertJsonPath('candidate.sms_consent', false)->assertJsonPath('candidate.location_consent', false)
            ->assertJsonPath('candidate.email', 'profile@example.org')->assertJsonPath('candidate.recent_company', 'Example')
            ->assertJsonPath('candidate.languages', ['Hindi'])->assertJsonPath('candidate.state_id', $data['state_id'])
            ->assertJsonPath('candidate.expected_monthly_salary', 16000);
        $this->assertDatabaseHas('candidate_consents', ['purpose' => 'location', 'granted' => false, 'source' => 'candidate_profile']);
        $this->assertDatabaseHas('candidate_consents', ['purpose' => 'sms', 'granted' => false, 'source' => 'candidate_profile']);
        $this->assertDatabaseHas('candidate_languages', ['language_option_id' => $data['language_option_ids'][0]]);
        $this->patchJson($url, ['section' => 'work-experience', 'experience_level_option_id' => $data['experience_level_option_id']])
            ->assertOk()->assertJsonPath('candidate.recent_company', null);
        $this->patchJson($url, ['section' => 'skills-languages', 'language_option_ids' => []])
            ->assertOk()->assertJsonPath('candidate.languages', []);
        $this->assertDatabaseCount('candidate_languages', 0);
    }

    public function test_section_updates_reject_invalid_values_without_modifying_other_sections(): void
    {
        $data = $this->validPayload();
        $this->postJson('/api/candidates', $data)->assertCreated();
        $before = Candidate::firstOrFail()->getAttributes();
        foreach ([
            ['work-experience', 'experience_level_option_id', $data['industry_option_id']],
            ['skills-languages', 'language_option_ids', [$data['industry_option_id']]],
            ['privacy-communication', 'call_consent', 'invalid'],
            ['my-locations', 'state_id', 0],
        ] as [$section, $field, $value]) {
            $this->patchJson('/candidate-api/profile', ['section' => $section, $field => $value] + ($section === 'my-locations' ? $data : []))
                ->assertUnprocessable()->assertJsonValidationErrors($field);
        }
        $this->assertSame($before, Candidate::firstOrFail()->getAttributes());
    }

    public function test_can_skip_every_profile_section_and_open_dashboard(): void
    {
        $payload = array_intersect_key($this->validPayload(), array_flip([
            'whatsapp', 'location_consent', 'photo_consent', 'call_consent', 'sms_consent',
            'whatsapp_consent', 'email_consent', 'terms_accepted', 'privacy_accepted', 'registration_source',
        ]));
        $this->postJson('/api/candidates', $payload + ['full_name' => '', 'skill_option_ids' => [], 'relocation_preference' => 'No'])->assertCreated();
        $candidate = Candidate::firstOrFail();
        $this->assertNull($candidate->age);
        $this->assertSame('', $candidate->skills);
        $this->assertSame([], $candidate->preferred_locations);
        $this->assertSame([], $candidate->languages);
        $this->getJson('/candidate-api/dashboard')->assertOk()->assertJsonPath('profile.completion', 0);
        $profile = $this->getJson('/candidate-api/profile/details')->assertOk()->json('candidate');

        $filled = array_replace($profile, $this->validPayload(), [
            'age' => null, 'last_name' => '', 'expected_monthly_salary' => null,
        ]);
        $this->patchJson('/candidate-api/profile', $filled)->assertOk()->assertJsonPath('candidate.age', 24);
        $this->getJson('/candidate-api/dashboard')->assertOk()->assertJsonPath('profile.completion', 100);
    }

    private function validPayload(): array
    {
        return [
            'first_name' => 'Asha', 'last_name' => 'Sharma',
            'whatsapp' => '9876543211', 'alternate_mobile' => '9876543212',
            'email' => 'asha@example.com', 'password' => 'SecurePass123',
            'password_confirmation' => 'SecurePass123', 'gender' => 'Female', 'date_of_birth' => now()->subYears(24)->toDateString(),
            'qualification' => 'ITI', 'state' => 'Rajasthan', 'district' => 'Jaipur',
            'qualification_option_id' => DB::table('master_options')->where('type', 'qualification')->where('slug', 'iti')->value('id'),
            'state_id' => DB::table('states')->where('slug', 'rajasthan')->value('id'),
            'district_id' => DB::table('districts')->where('slug', 'jaipur')->value('id'),
            'district_is_custom' => false,
            'experience_level_option_id' => DB::table('master_options')->where('type', 'experience_level')->where('slug', 'fresher')->value('id'),
            'industry_option_id' => DB::table('master_options')->where('type', 'industry')->where('slug', 'manufacturing')->value('id'),
            'language_option_ids' => [DB::table('master_options')->where('type', 'language')->where('slug', 'hindi')->value('id')],
            'current_location' => 'Sanganer', 'permanent_location' => 'Jaipur',
            'preferred_locations' => ['Jaipur, Rajasthan'], 'relocation_preference' => 'No',
            'skills' => 'Machine operation, 5S', 'experience_type' => 'Fresher',
            'expected_monthly_salary' => 15000, 'availability' => 'Yes',
            'preferred_industry' => 'Manufacturing', 'languages' => ['Hindi'],
            'training_status' => 'Not enrolled', 'aadhaar_number' => '1234 1234 1234',
            'location_consent' => false, 'photo_consent' => true, 'call_consent' => true,
            'sms_consent' => true, 'whatsapp_consent' => true, 'email_consent' => true,
            'terms_accepted' => true, 'privacy_accepted' => true, 'registration_source' => 'public',
        ];
    }
}
