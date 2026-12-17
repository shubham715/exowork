<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCandidateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('district') && in_array($this->input('relocation_preference'), ['No', 'Yes - within district'], true)) {
            $this->merge(['preferred_locations' => [implode(', ', array_filter([(string) $this->input('district'), (string) $this->input('state')]))]]);
        }
        if (is_string($this->input('full_name'))) {
            $name = preg_replace('/\s+/u', ' ', trim($this->input('full_name')));
            $parts = explode(' ', $name, 2);
            $this->merge(['full_name' => $name, 'first_name' => $parts[0], 'last_name' => $parts[1] ?? '']);
        }
        $qualification = \Illuminate\Support\Facades\DB::table('master_options')->where('id', $this->qualification_option_id)->where('type', 'qualification')->value('name') ?? (string) $this->qualification;
        $experience = \Illuminate\Support\Facades\DB::table('master_options')->where('id', $this->experience_level_option_id)->where('type', 'experience_level')->value('name') ?? (string) $this->experience_type;
        $this->merge(['qualification' => $qualification, 'experience_type' => $experience, 'availability' => 'Yes']);
        if ($experience === 'Fresher') $this->merge(['expected_monthly_salary' => null]);
        if (is_array($this->input('education_details'))) {
            $this->merge(['education_details' => array_intersect_key($this->input('education_details'), array_flip(\App\Services\CandidateEducation::fields($qualification)))]);
        }
        // Public clients never choose or override training relationships.
        $fields = ['training_status' => 'Not enrolled', 'training_partner' => null, 'training_center' => null, 'batch_code' => null, 'batch_end_date' => null];
        if ($this->filled('invite_token')) {
            $center = \App\Services\CenterInvite::resolve((string) $this->invite_token);
            $fields = ['training_status' => $center->batch->status === 'completed' ? 'Completed' : 'Ongoing', 'training_partner' => $center->partner_name, 'training_center' => $center->name, 'batch_code' => $center->batch->code, 'batch_end_date' => $center->batch->ends_on];
        }
        $this->merge($fields);
        $this->merge([
            'whatsapp' => preg_replace('/\D+/', '', (string) $this->whatsapp),
            'alternate_mobile' => preg_replace('/\D+/', '', (string) $this->alternate_mobile) ?: null,
            'aadhaar_number' => preg_replace('/\D+/', '', (string) $this->aadhaar_number) ?: null,
            'email' => $this->filled('email') ? strtolower(trim((string) $this->email)) : null,
        ]);
    }

    public function rules(): array
    {
        return $this->candidateRules(false);
    }

    public function candidateRules(bool $requireProfile): array
    {
        $profile = $requireProfile ? 'required' : 'nullable';
        $school = in_array(\App\Services\CandidateEducation::type((string) $this->qualification), ['school', 'seniorSchool']);
        $education = $requireProfile && $this->has('education_details');
        return [
            'education_details' => ['sometimes', 'array'],
            'education_details.institution' => [Rule::requiredIf($education), 'nullable', 'string', 'max:200'],
            'education_details.board' => [Rule::requiredIf($education && $school), 'nullable', 'string', 'max:200'],
            'education_details.course' => [Rule::requiredIf($education && ! $school), 'nullable', 'string', 'max:200'],
            'education_details.specialization' => ['nullable', 'string', 'max:200'],
            'education_details.stream' => ['nullable', 'string', 'max:200'],
            'education_details.completionMonth' => ['nullable', Rule::in(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])],
            'education_details.completionYear' => [Rule::requiredIf($education), 'nullable', 'integer', 'between:1950,'.(now()->year + 10)],
            'education_details.medium' => ['nullable', 'string', 'max:200'],
            'full_name' => ['sometimes', $profile, 'string', 'max:160'],
            'first_name' => [$profile, 'string', 'max:80'],
            'last_name' => [Rule::requiredIf($requireProfile && ! $this->filled('full_name')), 'nullable', 'string', 'max:80'],
            'whatsapp' => ['required', 'digits:10', 'unique:candidates,whatsapp'],
            'alternate_mobile' => ['nullable', 'digits:10', 'different:whatsapp'],
            'email' => ['nullable', 'email:rfc', 'max:255', 'unique:candidates,email'],
            'password' => ['nullable', 'confirmed', 'min:8', 'max:72'],
            'gender' => [$profile, Rule::in(['Female', 'Male', 'Other', 'Prefer not to say'])],
            'date_of_birth' => [$profile, 'date_format:Y-m-d', 'before_or_equal:'.now()->subYears(15)->toDateString(), 'after:'.now()->subYears(81)->toDateString()],
            'qualification' => [$profile, 'string', 'max:60'],
            'qualification_option_id' => [$profile, 'integer'],
            'state' => [$profile, 'string', 'max:80'],
            'state_id' => ['nullable', 'integer'],
            'district' => [$profile, 'string', 'max:80'],
            'district_id' => [Rule::requiredIf(($requireProfile || $this->filled('district')) && ! $this->boolean('district_is_custom')), 'nullable', 'integer'],
            'district_is_custom' => [$profile, 'boolean'],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
            'google_place_id' => ['nullable', 'string', 'max:255'],
            'location_source' => ['sometimes', \Illuminate\Validation\Rule::in(['manual', 'google_places', 'device'])],
            'current_location' => [$profile, 'string', 'max:255'],
            'permanent_location' => [$profile, 'string', 'max:255'],
            'preferred_locations' => [$profile, 'array', $requireProfile ? 'min:1' : 'min:0', 'max:10'],
            'preferred_locations.*' => ['string', 'max:120', function ($attribute, $value, $fail) {
                if ($this->input('relocation_preference') !== 'Yes - within state' || ! is_string($value)) return;
                $parts = explode(', ', $value);
                $district = $parts[0];
                $state = (string) $this->input('state');
                $valid = \Illuminate\Support\Facades\DB::table('districts as d')->join('states as s', 's.id', '=', 'd.state_id')
                    ->where('d.name', $district)->where('s.name', $state)->where('d.is_active', true)->where('s.is_active', true)->exists();
                if (! $valid || (count($parts) > 1 && implode(', ', array_slice($parts, 1)) !== $state)) $fail('Choose a district within your current state.');
            }],
            'relocation_preference' => [$profile, 'string', 'max:40'],
            'skills' => [$profile, 'string', 'max:2000'],
            'skill_option_ids' => ['sometimes', 'array', $requireProfile ? 'min:1' : 'min:0', 'max:20'],
            'skill_option_ids.*' => ['integer', 'distinct'],
            'experience_type' => [$profile, 'string', 'max:20'],
            'experience_level_option_id' => [$profile, 'integer'],
            'recent_company' => ['nullable', 'string', 'max:200'],
            'work_started_month' => ['nullable', 'date_format:Y-m', 'after_or_equal:1950-01', 'before_or_equal:'.now()->format('Y-m')],
            'experience_details' => ['nullable', 'string', 'max:2000'],
            'expected_monthly_salary' => [Rule::requiredIf($requireProfile && $this->experience_type !== 'Fresher'), 'nullable', 'integer', 'between:0,10000000'],
            'availability' => ['required', Rule::in(['Yes', 'No', 'Available after training'])],
            'preferred_industry' => [$profile, 'string', 'max:60'],
            'industry_option_id' => [$profile, 'integer'],
            'languages' => [$profile, 'array', $requireProfile ? 'min:1' : 'min:0', 'max:10'],
            'languages.*' => ['string', 'max:40'],
            'language_option_ids' => [$profile, 'array', $requireProfile ? 'min:1' : 'min:0', 'max:10'],
            'language_option_ids.*' => ['integer'],
            'training_status' => ['required', Rule::in(['Ongoing', 'Completed', 'Not enrolled'])],
            'training_partner' => ['nullable', 'string', 'max:255'],
            'training_center' => ['nullable', 'required_unless:training_status,Not enrolled', 'string', 'max:255'],
            'batch_code' => ['nullable', 'required_unless:training_status,Not enrolled', 'string', 'max:80'],
            'batch_end_date' => ['nullable', Rule::requiredIf(! $this->filled('invite_token') && $this->training_status !== 'Not enrolled'), 'date'],
            'aadhaar_number' => ['nullable', 'digits:12'],
            'location_consent' => ['required', 'boolean'],
            'photo_consent' => ['required', 'boolean'],
            'call_consent' => ['required', 'boolean'],
            'sms_consent' => ['required', 'boolean'],
            'whatsapp_consent' => ['required', 'boolean'],
            'email_consent' => ['required', 'boolean'],
            'terms_accepted' => ['accepted'],
            'privacy_accepted' => ['accepted'],
            'registration_source' => ['required', Rule::in(['public'])],
            'invite_token' => ['nullable', 'string', 'max:2048'],
            'draft_token' => ['nullable', 'string', 'size:64'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'resume' => ['nullable', 'file', 'mimes:pdf,doc,docx', 'max:5120'],
            'certificate' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ];
    }
}
