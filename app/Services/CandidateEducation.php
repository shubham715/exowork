<?php

namespace App\Services;

class CandidateEducation
{
    public static function type(string $qualification): string
    {
        return match (true) {
            (bool) preg_match('/post\s*graduate/i', $qualification) => 'postgraduate',
            (bool) preg_match('/graduate/i', $qualification) => 'graduate',
            stripos($qualification, 'diploma') !== false => 'diploma',
            stripos($qualification, 'iti') !== false => 'iti',
            str_contains($qualification, '12') => 'seniorSchool',
            default => 'school',
        };
    }

    public static function fields(string $qualification): array
    {
        $type = self::type($qualification);
        $fields = ['institution', 'completionMonth', 'completionYear', 'medium'];
        $fields[] = in_array($type, ['school', 'seniorSchool']) ? 'board' : 'course';
        if (in_array($type, ['iti', 'diploma'])) $fields[] = 'board';
        if ($type === 'seniorSchool') $fields[] = 'stream';
        if (in_array($type, ['graduate', 'postgraduate', 'diploma'])) $fields[] = 'specialization';
        return $fields;
    }
}
