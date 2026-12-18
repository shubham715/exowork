<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

class Candidate extends Authenticatable
{
    use HasFactory;

    protected $guarded = ['id', 'candidate_code'];

    protected $hidden = ['password', 'remember_token', 'aadhaar_number', 'registration_ip', 'import_data', 'test_phone'];

    public function jobSearchLocations(): array
    {
        $places = [['state' => trim((string) $this->state), 'district' => trim((string) $this->district)]];
        foreach ($this->preferred_locations ?? [] as $value) {
            $parts = array_map('trim', explode(',', $value));
            if (count($parts) === 2 && $parts[0] !== '' && $parts[1] !== '') {
                $places[] = ['state' => $parts[1], 'district' => $parts[0]];
            }
        }

        return $places;
    }

    public function scopeVisibleInListings($query)
    {
        return $query->where(fn ($q) => $q->whereNull('candidates.call_status')->orWhere('candidates.call_status', '!=', 'not_looking'));
    }

    public function isTrainingLinked(): bool
    {
        return $this->training_center_id !== null
            || $this->training_partner_id !== null
            || in_array($this->registration_source, ['center', 'center_csv'], true);
    }

    protected function casts(): array
    {
        return [
            'import_data' => 'encrypted:array',
            'password' => 'hashed',
            'aadhaar_number' => 'encrypted',
            'preferred_locations' => 'array',
            'languages' => 'array',
            'resume_settings' => 'array',
            'education_details' => 'array',
            'batch_end_date' => 'date',
            'date_of_birth' => 'date',
            'location_consent' => 'boolean',
            'photo_consent' => 'boolean',
            'call_consent' => 'boolean',
            'sms_consent' => 'boolean',
            'whatsapp_consent' => 'boolean',
            'email_consent' => 'boolean',
            'terms_accepted_at' => 'datetime',
            'privacy_accepted_at' => 'datetime',
        ];
    }
}
