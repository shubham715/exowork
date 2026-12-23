<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class OpenJobs
{
    public const JOB_DETAILS = [
        'j.id', 'j.title', 'j.description', 'j.district', 'j.state', 'j.salary_min',
        'j.salary_max', 'j.salary_type', 'j.job_type', 'j.workplace_type', 'j.industry',
        'j.responsibilities', 'j.benefits', 'j.location', 'j.published_at', 'j.openings',
        'j.night_shift', 'j.internship_months', 'j.experience_years', 'j.average_incentive',
        'j.requirements', 'j.description_format', 'j.responsibilities_format', 'j.education', 'j.skills', 'j.experience', 'j.application_deadline', 'j.hiring_locations',
    ];

    public static function query(): Builder
    {
        return DB::table('job_posts as j')->join('employers as e', 'e.id', '=', 'j.employer_id')
            ->whereIn('j.status', ['active', 'published'])->where('e.status', 'verified')
            ->whereNull('j.deleted_at')->whereNull('e.deleted_at')
            ->where(fn ($query) => $query->whereNull('j.application_deadline')
                ->orWhere('j.application_deadline', '>=', now('Asia/Kolkata')->toDateString()));
    }

}
