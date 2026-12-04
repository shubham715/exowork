<?php

namespace App\Services;

use App\Models\Candidate;

class CandidateResume
{
    public function download(Candidate $candidate)
    {
        $sections = [];
        foreach ([
            'Email' => $candidate->email,
            'Phone' => $candidate->whatsapp,
            'Location' => implode(', ', array_filter([$candidate->location_consent ? $candidate->current_location : null, $candidate->district, $candidate->state])),
            'Education' => $candidate->qualification,
            'Skills' => $candidate->skills,
            'Experience' => $candidate->experience_type,
            'Experience details' => $candidate->experience_details,
            'Training' => $candidate->training_course,
            'Languages' => $candidate->languages,
            'Preferred locations' => $candidate->preferred_locations,
            'Availability' => $candidate->availability,
        ] as $label => $value) {
            if (is_array($value)) {
                $value = implode(', ', array_filter($value, 'is_scalar'));
            }
            if (filled($value)) {
                $sections[$label] = (string) $value;
            }
        }

        return response()->view('resumes.generated', [
            'name' => trim($candidate->first_name.' '.$candidate->last_name),
            'code' => $candidate->candidate_code,
            'sections' => $sections,
        ])->withHeaders([
            'Content-Disposition' => 'attachment; filename="candidate-'.(int) $candidate->id.'-resume.html"',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        ]);
    }
}
