<?php

namespace App\Services;

class JobLocations
{
    public static function additional(object $job): array
    {
        $locations = $job->hiring_locations ?? [];

        return is_array($locations) ? $locations : (json_decode($locations, true) ?? []);
    }

    public static function all(object $job): array
    {
        return [
            ['state' => $job->state ?? null, 'district' => $job->district ?? null, 'location' => $job->location ?? null],
            ...self::additional($job),
        ];
    }
}
