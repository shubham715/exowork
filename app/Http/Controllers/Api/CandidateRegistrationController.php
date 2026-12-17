<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCandidateRequest;
use App\Models\Candidate;
use App\Models\CandidateDraft;
use App\Services\AuthVerification;
use App\Services\CandidateMasterData;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class CandidateRegistrationController extends Controller
{
    public function store(StoreCandidateRequest $request): JsonResponse
    {
        $verification = app(AuthVerification::class);
        $testAccountPhone = $verification->requireRegistration($request, 'candidate', (string) $request->input('whatsapp'));
        [$validated, $languageIds] = CandidateMasterData::resolve($request->validated(), allowPartial: true);
        if ($testAccountPhone !== null) {
            $validated['test_phone'] = $validated['whatsapp'];
            $validated['whatsapp'] = $testAccountPhone;
        }
        // The candidate table stores missing text as empty strings and lists as JSON arrays.
        foreach (['first_name', 'gender', 'qualification', 'state', 'district', 'current_location', 'permanent_location', 'relocation_preference', 'skills', 'experience_type', 'preferred_industry'] as $field) {
            $validated[$field] ??= '';
        }
        $validated['preferred_locations'] ??= [];
        $validated['languages'] ??= [];
        $validated['district_is_custom'] ??= false;
        $validated['age'] = empty($validated['date_of_birth']) ? null : (int) \Carbon\CarbonImmutable::parse($validated['date_of_birth'])->diffInYears(\Carbon\CarbonImmutable::today());
        $inviteFields = [];
        if ($request->filled('invite_token')) {
            $center = \App\Services\CenterInvite::resolve($request->invite_token);
            $batch = $center->batch;
            $inviteFields = ['training_center_id' => $center->id, 'training_partner_id' => $center->training_partner_id, 'training_batch_id' => $batch->id, 'batch_code' => $batch->code, 'training_status' => $batch->status === 'completed' ? 'Completed' : 'Ongoing', 'training_center' => $center->name, 'training_partner' => $center->partner_name, 'batch_end_date' => $batch->ends_on];
        }
        $storedFiles = [];
        $photoBytes = $request->hasFile('photo') ? app(\App\Services\ProfilePhoto::class)->thumbnail($request->file('photo')) : null;
        $proof = $verification->registrationProof($request, 'candidate', (string) $request->input('verification_token'));
        if (! $photoBytes && ($proof['test_account_phone'] ?? $proof['phone'] ?? null) === $validated['whatsapp']) {
            $hash = hash_hmac('sha256', 'candidate-progress:'.$validated['whatsapp'].':'.($validated['invite_token'] ?? ''), config('app.key'));
            $draftPhoto = CandidateDraft::where('token_hash', $hash)->where('expires_at', '>', now())->first()?->photo_path;
            if ($draftPhoto && Storage::exists($draftPhoto)) $photoBytes = Storage::get($draftPhoto);
        }

        try {
            $candidate = DB::transaction(function () use ($request, $validated, $languageIds, $inviteFields, $photoBytes, &$storedFiles) {
                if (!empty($inviteFields)) {
                    $batch = DB::table('training_batches')->where('id', $inviteFields['training_batch_id'])->lockForUpdate()->first();
                    if (!$batch || $batch->status === 'cancelled' || ($batch->capacity !== null && Candidate::where('training_batch_id', $batch->id)->count() >= $batch->capacity)) {
                        throw \Illuminate\Validation\ValidationException::withMessages(['invite_token' => 'This batch is unavailable or full. Please contact your training center.']);
                    }
                }
                foreach (['resume', 'certificate'] as $file) {
                    if ($request->hasFile($file)) {
                        $storedFiles[$file] = $request->file($file)->store("candidate-documents/{$file}");
                    }
                }

                $candidate = Candidate::create([
                    ...Arr::except($validated, ['full_name', 'password_confirmation', 'terms_accepted', 'privacy_accepted', 'photo', 'resume', 'certificate', 'draft_token', 'invite_token']),
                    ...$inviteFields,
                    'last_name' => $validated['last_name'] ?? '',
                    'registration_source' => 'public',
                    'photo_path' => $storedFiles['photo'] ?? null,
                    'resume_path' => $storedFiles['resume'] ?? null,
                    'certificate_path' => $storedFiles['certificate'] ?? null,
                    'terms_accepted_at' => now(),
                    'privacy_accepted_at' => now(),
                    'consent_notice_version' => '1.0',
                    'registration_ip' => $request->ip(),
                ]);

                $candidate->forceFill([
                    'candidate_code' => 'EXO-CAN-'.str_pad((string) $candidate->id, 6, '0', STR_PAD_LEFT),
                ])->save();
                if ($photoBytes) {
                    $name = \Illuminate\Support\Str::slug(trim($candidate->first_name.' '.$candidate->last_name)) ?: 'candidate';
                    $path = 'candidate-profiles/'.$candidate->id.'/'.$candidate->candidate_code.'-'.$name.'-profile.jpg';
                    $storedFiles['photo'] = app(\App\Services\ProfilePhoto::class)->store($photoBytes, $path);
                    $candidate->forceFill(['photo_path' => $path])->save();
                }
                CandidateMasterData::saveLanguages($candidate->id, $languageIds);

                foreach (['location', 'photo', 'call', 'sms', 'whatsapp', 'email'] as $purpose) {
                    DB::table('candidate_consents')->insert([
                        'candidate_id' => $candidate->id,
                        'purpose' => $purpose,
                        'granted' => $validated[$purpose.'_consent'],
                        'notice_version' => '1.0',
                        'source' => 'public',
                        'ip_address' => $request->ip(),
                        'recorded_at' => now(),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
                foreach (['terms', 'privacy'] as $purpose) {
                    DB::table('candidate_consents')->insert([
                        'candidate_id' => $candidate->id,
                        'purpose' => $purpose,
                        'granted' => true,
                        'notice_version' => '1.0',
                        'source' => 'public',
                        'ip_address' => $request->ip(),
                        'recorded_at' => now(),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
                foreach ($storedFiles as $type => $path) {
                    $file = $request->file($type);
                    DB::table('candidate_documents')->insert([
                        'candidate_id' => $candidate->id,
                        'type' => $type,
                        'disk' => config('filesystems.default'),
                        'path' => $path,
                        'original_name' => $type === 'photo' ? basename($path) : $file->getClientOriginalName(),
                        'mime_type' => $type === 'photo' ? 'image/jpeg' : $file->getMimeType(),
                        'size_bytes' => $type === 'photo' ? Storage::size($path) : $file->getSize(),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                app(\App\Services\AdminEmail::class)->send('New candidate registered', trim($candidate->first_name.' '.$candidate->last_name), '/admin/candidates/'.$candidate->candidate_code, ['Candidate ID' => $candidate->candidate_code]);
                return $candidate;
            });
        } catch (\Throwable $exception) {
            foreach ($storedFiles as $path) {
                Storage::delete($path);
            }

            throw $exception;
        }

        if (! empty($validated['draft_token'])) {
            CandidateDraft::query()
                ->where('token_hash', hash('sha256', $validated['draft_token']))
                ->delete();
        }

        $progressHash = hash_hmac('sha256', 'candidate-progress:'.$candidate->whatsapp.':'.($validated['invite_token'] ?? ''), config('app.key'));
        $progressDrafts = CandidateDraft::where('token_hash', $progressHash)->orWhere('phone_hash', \App\Services\CandidateProgress::phoneHash($candidate->whatsapp))->get();
        foreach ($progressDrafts as $progressDraft) {if ($progressDraft->photo_path) Storage::delete($progressDraft->photo_path); $progressDraft->delete();}
        $verification->consume($request);
        Auth::guard('web')->logout();
        Auth::guard('candidate')->login($candidate->refresh());
        $request->session()->regenerate();
        return response()->json([
            'message' => 'Candidate profile created successfully.',
            'csrf_token' => $request->session()->token(),
            'candidate' => [
                'id' => $candidate->id,
                'candidate_code' => $candidate->candidate_code,
                'first_name' => $candidate->first_name,
            ],
        ], 201);
    }
}
