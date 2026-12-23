<?php

namespace App\Services;

use App\Models\Candidate;

class JobEligibility
{
    // Free-text requirements are matched conservatively; expose the rule to employers.
    public function matches(object $job, Candidate $candidate): bool
    {
        $normal = fn ($value) => mb_strtolower(trim((string) $value));
        $education = $normal(CandidateImportNormalizer::qualification((string)$job->education));
        $qualification = $normal(CandidateImportNormalizer::qualification((string)$candidate->qualification));
        if ($education && !in_array($education, ['any','no minimum qualification'], true) && (!$qualification || !str_contains($education, $qualification))) return false;
        $experience = $normal($job->experience);
        if ($experience && !str_contains($experience, $normal($candidate->experience_type))) return false;
        $skills = array_filter(array_map($normal, preg_split('/[,;\n]+/', (string) $job->skills)));
        foreach ($skills as $skill) {
            if (!str_contains($normal($candidate->skills), $skill)) return false;
        }
        if ($job->workplace_type !== 'Remote' && !str_starts_with($normal($candidate->relocation_preference), 'yes')) {
            $places = $candidate->jobSearchLocations();
            // Keep older district-only preferences usable.
            foreach ($candidate->preferred_locations ?? [] as $value) {
                if (!str_contains($value, ',')) $places[] = ['district' => $value, 'state' => ''];
            }
            $matched = false;
            foreach (JobLocations::all($job) as $location) {
                foreach ($places as $place) {
                    if ($normal($place['district']) === $normal($location['district'] ?? '')
                        && (!$place['state'] || empty($location['state']) || $normal($place['state']) === $normal($location['state']))) {
                        $matched = true;
                        break 2;
                    }
                }
            }
            if (!$matched) return false;
        }
        return ($job->salary_type ?? null) === 'Hourly' || !$job->salary_max || $candidate->expected_monthly_salary <= $job->salary_max;
    }
}
