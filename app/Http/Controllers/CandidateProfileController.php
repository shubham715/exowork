<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use App\Services\CandidateEducation;
use App\Services\CandidateMasterData;
use App\Services\ProfilePhoto;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CandidateProfileController extends Controller
{
    public function photo(Request $request)
    {
        $candidate = $request->user('candidate');
        abort_unless($candidate?->photo_path, 404);
        $disk = str_starts_with($candidate->photo_path, 'demo-profiles/') ? \Illuminate\Support\Facades\Storage::disk('public') : \Illuminate\Support\Facades\Storage::disk();
        abort_unless($disk->exists($candidate->photo_path), 404);
        return $disk->response($candidate->photo_path, basename($candidate->photo_path), ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'], 'inline');
    }

    public function updatePhoto(Request $request, ProfilePhoto $photos): JsonResponse
    {
        $request->validate(['photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072']], [], [
            'photo' => __('profile_photo.label'),
        ]);
        $candidate = $request->user('candidate');
        $directory = 'candidate-profiles/'.$candidate->id.'/';
        $version = Str::uuid()->toString();
        $path = $photos->store($photos->thumbnail($request->file('photo')), $directory.$version.'.jpg');
        try {
            $previous = DB::transaction(function () use ($candidate, $path) {
                $owner = Candidate::whereKey($candidate->id)->lockForUpdate()->firstOrFail();
                $previous = $owner->photo_path;
                $owner->photo_path = $path;
                $owner->saveOrFail();

                return $previous;
            });
        } catch (\Throwable $exception) {
            Storage::delete($path);
            throw $exception;
        }
        if ($previous && str_starts_with($previous, $directory)) {
            Storage::delete($previous);
        }

        $candidate->refresh();

        return response()->json(['photo_url' => '/candidate-api/profile/photo?v='.$version]);
    }

    public function show(Request $request): JsonResponse
    {
        /** @var Candidate $candidate */
        $candidate = $request->user('candidate');

        return response()->json(['candidate' => $this->profileData($candidate)]);
    }

    public function update(Request $request): JsonResponse
    {
        /** @var Candidate $candidate */
        $candidate = $request->user('candidate');
        if ($request->input('section') === 'availability') {
            $values = $candidate->isTrainingLinked() ? ['Yes', 'No', 'Available after training'] : ['Yes', 'No'];
            $candidate->update($request->validate(['availability' => ['required', Rule::in($values)]]));

            return response()->json(['availability' => $candidate->availability]);
        }

        if ($request->input('section') === 'education') {
            $details = $request->validate([
                'qualification_option_id' => ['required', 'integer'],
                'education_details' => ['present', 'array'],
                'education_details.*' => ['nullable', 'string', 'max:200'],
            ], [
                'qualification_option_id.*' => __('candidate_profile.qualification'),
                'education_details.*' => __('candidate_profile.education'),
            ]);
            $qualification = DB::table('master_options')
                ->where('id', $details['qualification_option_id'])
                ->where('type', 'qualification')->where('is_active', true)->value('name');
            if (! $qualification) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'qualification_option_id' => __('candidate_profile.qualification'),
                ]);
            }
            $candidate->update([
                'qualification_option_id' => $details['qualification_option_id'],
                'qualification' => $qualification,
                'education_details' => Arr::only($details['education_details'], CandidateEducation::fields($qualification)),
            ]);

            return response()->json(['candidate' => $this->profileData($candidate->fresh())]);
        }

        $personalRules = [
            'email' => ['nullable', 'email:rfc', 'max:255', Rule::unique('candidates', 'email')->ignore($candidate->id)],
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'alternate_mobile' => ['nullable', 'digits:10', 'different:whatsapp', Rule::unique('candidates', 'alternate_mobile')->ignore($candidate->id)],
            'gender' => ['required', Rule::in(['Female', 'Male', 'Other', 'Prefer not to say'])],
            'age' => ['required_without:date_of_birth', 'nullable', 'integer', 'between:15,80'],
            'date_of_birth' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:'.now()->subYears(15)->toDateString(), 'after:'.now()->subYears(81)->toDateString()],
        ];
        if ($request->input('section') === 'personal') {
            $request->merge(['whatsapp' => $candidate->whatsapp]);
            $rules = array_map(fn ($rules) => ['sometimes', ...$rules], $personalRules);
            $details = $request->validate($rules);
            if (! empty($details['date_of_birth'])) {
                $details['age'] = \Carbon\Carbon::parse($details['date_of_birth'])->age;
            }
            if (array_key_exists('last_name', $details)) {
                $details['last_name'] ??= '';
            }
            $candidate->fill($details)->save();

            return response()->json(['candidate' => $this->profileData($candidate->fresh())]);
        }
        $section = $request->input('section');
        if ($section === 'privacy-communication') {
            $details = $request->validate(array_fill_keys([
                'location_consent', 'photo_consent', 'call_consent', 'sms_consent', 'whatsapp_consent', 'email_consent',
            ], ['sometimes', 'boolean']));

            return $this->saveProfile($request, $candidate, $details);
        }
        if ($section === 'work-experience') {
            $details = $request->validate([
                'experience_level_option_id' => ['required', 'integer', 'min:1'],
                'recent_company' => ['nullable', 'string', 'max:200'],
                'work_started_month' => ['nullable', 'date_format:Y-m', 'after_or_equal:1950-01', 'before_or_equal:'.now()->format('Y-m')],
                'experience_details' => ['nullable', 'string', 'max:2000'],
            ]);
            [$resolved] = CandidateMasterData::resolve($details, true);
            if ($resolved['experience_type'] === 'Fresher') {
                $resolved['recent_company'] = $resolved['work_started_month'] = $resolved['experience_details'] = null;
            }

            return $this->saveProfile($request, $candidate, Arr::only($resolved, [
                'experience_level_option_id', 'experience_type', 'recent_company', 'work_started_month', 'experience_details',
            ]));
        }
        if ($section === 'skills-languages') {
            $details = $request->validate([
                'industry_option_id' => ['required_with:skill_option_ids', 'integer', 'min:1'],
                'skill_option_ids' => ['required_with:industry_option_id', 'array', 'list', 'min:1', 'max:20'],
                'skill_option_ids.*' => ['required', 'integer', 'distinct'],
                'language_option_ids' => ['sometimes', 'array', 'list', 'max:10'],
                'language_option_ids.*' => ['required', 'integer', 'distinct'],
            ]);
            [$resolved, $languageIds] = CandidateMasterData::resolve($details, true);
            $syncLanguages = array_key_exists('language_option_ids', $details);
            if ($syncLanguages && ! $languageIds) {
                $resolved['languages'] = [];
            }

            return $this->saveProfile($request, $candidate, Arr::only($resolved, [
                'industry_option_id', 'preferred_industry', 'skills', 'languages',
            ]), $syncLanguages ? $languageIds : null);
        }
        if ($section === 'my-locations') {
            $details = $request->validate([
                'state_id' => ['required', 'integer', 'min:1'],
                'district' => ['required', 'string', 'max:80'],
                'district_id' => [Rule::requiredIf(! $request->boolean('district_is_custom')), 'nullable', 'integer'],
                'district_is_custom' => ['required', 'boolean'],
                'current_location' => ['required', 'string', 'max:255'],
                'permanent_location' => ['required', 'string', 'max:255'],
                'location_consent' => ['sometimes', 'boolean'],
                'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
                'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
                'google_place_id' => ['nullable', 'string', 'max:255'],
                'location_source' => ['sometimes', Rule::in(['manual', 'google_places', 'device'])],
            ]);
            [$resolved] = CandidateMasterData::resolve($details);
            if (($resolved['location_source'] ?? null) === 'manual') {
                $resolved['latitude'] = $resolved['longitude'] = $resolved['google_place_id'] = null;
            }

            return $this->saveProfile($request, $candidate, $resolved);
        }
        if ($request->has('preferred_locations') && $request->preferred_locations !== $candidate->preferred_locations) {
            $request->validate([
                'preferred_locations' => ['array', 'list', 'max:10'],
                'preferred_locations.*' => ['required', 'string', 'distinct:ignore_case', 'max:120'],
            ]);
            $allowed = DB::table('districts as d')->join('states as s', 's.id', '=', 'd.state_id')
                ->where('d.is_active', true)->where('s.is_active', true)
                ->get(['d.name', 's.name as state'])->map(fn ($row) => $row->name.', '.$row->state)
                ->merge($candidate->preferred_locations ?? [])->all();
            $request->validate(['preferred_locations.*' => ['string', Rule::in($allowed)]], [
                'preferred_locations.*.in' => __('candidate_profile.location'),
            ]);
        }
        // The relocation column uses an empty string for an unanswered preference.
        if ($request->has('relocation_preference') && $request->input('relocation_preference') === null) {
            $request->merge(['relocation_preference' => '']);
        }
        $salaryRules = ['nullable', 'integer', 'between:0,10000000'];
        if ($request->input('section') === 'job-preferences') {
            $details = $request->validate([
                'preferred_locations' => ['sometimes', 'array', 'list', 'max:10'],
                'preferred_locations.*' => ['required', 'string', 'distinct:ignore_case', 'max:120'],
                'relocation_preference' => ['nullable', 'string', Rule::in(['No', 'Yes - within district', 'Yes - within state', 'Yes - anywhere in India', $candidate->relocation_preference])],
                'expected_monthly_salary' => $salaryRules,
            ]);
            $candidate->update($details);

            return response()->json(['candidate' => $this->profileData($candidate)]);
        }

        $validated = $request->validate([
            ...$personalRules,
            'education_details' => ['sometimes', 'array'],
            'education_details.*' => ['nullable', 'string', 'max:200'],
            'recent_company' => ['nullable', 'string', 'max:200'],
            'work_started_month' => ['nullable', 'date_format:Y-m', 'after_or_equal:1950-01', 'before_or_equal:'.now()->format('Y-m')],
            'qualification' => ['required', 'string', 'max:60'],
            'qualification_option_id' => ['required', 'integer'],
            'state' => ['required', 'string', 'max:80'],
            'state_id' => ['nullable', 'integer'],
            'district' => ['required', 'string', 'max:80'],
            'district_id' => [Rule::requiredIf(! $request->boolean('district_is_custom')), 'nullable', 'integer'],
            'district_is_custom' => ['required', 'boolean'],
            'current_location' => ['required', 'string', 'max:255'],
            'permanent_location' => ['required', 'string', 'max:255'],
            'preferred_locations' => ['sometimes', 'array', 'list', 'max:10'],
            'preferred_locations.*' => ['string', 'max:120'],
            'relocation_preference' => ['nullable', 'string', 'max:40'],
            'skill_option_ids' => ['sometimes', 'array', 'min:1', 'max:20'],
            'skill_option_ids.*' => ['integer', 'distinct'],
            'skills' => ['required', 'string', 'max:2000'],
            'experience_type' => ['required', 'string', 'max:20'],
            'experience_level_option_id' => ['required', 'integer'],
            'experience_details' => ['nullable', 'string', 'max:2000'],
            'expected_monthly_salary' => $salaryRules,
            'availability' => ['required', Rule::in(['Yes', 'No', 'Available after training'])],
            'preferred_industry' => ['required', 'string', 'max:60'],
            'industry_option_id' => ['required', 'integer'],
            'languages' => ['required', 'array', 'min:1', 'max:10'],
            'languages.*' => ['string', 'max:40'],
            'language_option_ids' => ['required', 'array', 'min:1', 'max:10'],
            'language_option_ids.*' => ['integer'],
            'location_consent' => ['required', 'boolean'],
            'photo_consent' => ['required', 'boolean'],
            'call_consent' => ['required', 'boolean'],
            'sms_consent' => ['required', 'boolean'],
            'whatsapp_consent' => ['required', 'boolean'],
            'email_consent' => ['required', 'boolean'],
        ]);

        $validated['last_name'] = $validated['last_name'] ?? '';
        [$resolved, $languageIds] = CandidateMasterData::resolve($validated);
        if (array_key_exists('education_details', $resolved)) {
            $resolved['education_details'] = Arr::only($resolved['education_details'] ?? [], CandidateEducation::fields($resolved['qualification']));
        } elseif ($resolved['qualification'] !== $candidate->qualification) {
            $resolved['education_details'] = null;
        }
        if (! empty($resolved['date_of_birth'])) $resolved['age'] = \Carbon\Carbon::parse($resolved['date_of_birth'])->age;
        return $this->saveProfile($request, $candidate, $resolved, $languageIds);
    }

    private function saveProfile(Request $request, Candidate $candidate, array $resolved, ?array $languageIds = null): JsonResponse
    {
        $changes = [];

        DB::transaction(function () use ($request, $candidate, $resolved, $languageIds, &$changes) {
            if (! $candidate->whatsapp_consent && ! empty($resolved['whatsapp_consent'])) {
                DB::table('whatsapp_opt_outs')->where('recipient', app(\App\Services\WhatsAppCloud::class)->recipient($candidate->whatsapp))->delete();
            }
            foreach (['location', 'photo', 'call', 'sms', 'whatsapp', 'email'] as $purpose) {
                $field = $purpose.'_consent';
                if (array_key_exists($field, $resolved) && (bool) $candidate->{$field} !== (bool) $resolved[$field]) {
                    $changes[] = [
                        'candidate_id' => $candidate->id,
                        'purpose' => $purpose,
                        'granted' => $resolved[$field],
                        'notice_version' => '1.0',
                        'source' => 'candidate_profile',
                        'ip_address' => $request->ip(),
                        'recorded_at' => now(),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }

            $candidate->fill(Arr::except($resolved, ['language_option_ids']))->save();
            if ($languageIds !== null) {
                DB::table('candidate_languages')->where('candidate_id', $candidate->id)->delete();
                CandidateMasterData::saveLanguages($candidate->id, $languageIds);
            }

            if ($changes) {
                DB::table('candidate_consents')->insert($changes);
            }
        });

        return response()->json([
            'message' => 'Profile updated successfully.',
            'candidate' => $this->profileData($candidate->fresh()),
        ]);
    }

    private function profileData(Candidate $candidate): array
    {
        $trainingLinked = $candidate->isTrainingLinked();

        return [
            'first_name' => $candidate->first_name,
            'last_name' => $candidate->last_name,
            'resume_settings' => $candidate->resume_settings,
            'full_name' => trim($candidate->first_name.' '.$candidate->last_name),
            'candidate_code' => $candidate->candidate_code,
            'whatsapp' => $candidate->test_phone ?? $candidate->whatsapp,
            'email' => $candidate->email,
            'alternate_mobile' => $candidate->alternate_mobile,
            'gender' => $candidate->gender,
            'age' => $candidate->age,
            'date_of_birth' => $candidate->date_of_birth?->toDateString(),
            'qualification' => $candidate->qualification,
            'education_details' => $candidate->education_details ?? [],
            'qualification_option_id' => $candidate->qualification_option_id,
            'state' => $candidate->state,
            'state_id' => $candidate->state_id,
            'district' => $candidate->district,
            'district_id' => $candidate->district_id,
            'district_is_custom' => (bool) $candidate->district_is_custom,
            'current_location' => $candidate->current_location,
            'permanent_location' => $candidate->permanent_location,
            'preferred_locations' => $candidate->preferred_locations ?? [],
            'relocation_preference' => $candidate->relocation_preference,
            'skills' => $candidate->skills,
            'experience_type' => $candidate->experience_type,
            'experience_level_option_id' => $candidate->experience_level_option_id,
            'experience_details' => $candidate->experience_details,
            'recent_company' => $candidate->recent_company,
            'work_started_month' => $candidate->work_started_month,
            'expected_monthly_salary' => $candidate->expected_monthly_salary,
            'availability' => $candidate->availability,
            'preferred_industry' => $candidate->preferred_industry,
            'industry_option_id' => $candidate->industry_option_id,
            'languages' => $candidate->languages ?? [],
            'training_linked' => $trainingLinked,
            ...($trainingLinked ? $candidate->only(['training_course', 'training_status', 'training_partner', 'training_center', 'batch_code'])
                + ['batch_end_date' => $candidate->batch_end_date?->toDateString()] : []),
            'location_consent' => (bool) $candidate->location_consent,
            'photo_consent' => (bool) $candidate->photo_consent,
            'call_consent' => (bool) $candidate->call_consent,
            'sms_consent' => (bool) $candidate->sms_consent,
            'whatsapp_consent' => (bool) $candidate->whatsapp_consent,
            'email_consent' => (bool) $candidate->email_consent,
            'photo_url' => $candidate->photo_path ? '/candidate-api/profile/photo' : null,
            'photo_added' => filled($candidate->photo_path),
            'aadhaar_added' => filled($candidate->getRawOriginal('aadhaar_number')),
            'profile_status' => $candidate->profile_status,
        ];
    }
}
