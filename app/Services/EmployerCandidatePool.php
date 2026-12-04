<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Carbon;

class EmployerCandidatePool
{
    public function records(int $employerId)
    {
        $pairs = DB::table('job_candidate_profiles')->whereNotNull('shortlisted_at')->select('job_post_id', 'candidate_id')
            ->union(DB::table('job_candidate_skips')->select('job_post_id', 'candidate_id'))
            ->union(DB::table('applications')->where(function ($q) {
                $q->whereIn('status', ['shortlisted', 'rejected'])
                    ->orWhereExists(fn ($i) => $i->selectRaw('1')->from('interviews')->whereColumn('application_id', 'applications.id'))
                    ->orWhereExists(fn ($p) => $p->selectRaw('1')->from('placement_outcomes')->whereColumn('application_id', 'applications.id'));
            })->select('job_post_id', 'candidate_id'));

        return DB::query()->fromSub($pairs, 'pool')
            ->join('job_posts as j', 'j.id', '=', 'pool.job_post_id')
            ->join('candidates as c', 'c.id', '=', 'pool.candidate_id')
            ->leftJoin('job_candidate_profiles as r', fn ($q) => $q->on('r.job_post_id', '=', 'j.id')->on('r.candidate_id', '=', 'c.id'))
            ->leftJoin('job_candidate_skips as s', fn ($q) => $q->on('s.job_post_id', '=', 'j.id')->on('s.candidate_id', '=', 'c.id'))
            ->leftJoin('applications as a', fn ($q) => $q->on('a.job_post_id', '=', 'j.id')->on('a.candidate_id', '=', 'c.id'))
            ->leftJoin('placement_outcomes as p', 'p.application_id', '=', 'a.id')
            ->leftJoin('interviews as i', function ($q) {
                $q->on('i.application_id', '=', 'a.id')->where('i.id', '=', DB::raw('(select max(latest.id) from interviews as latest where latest.application_id = a.id)'));
            })
            ->where('j.employer_id', $employerId)->whereNull('j.deleted_at')->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->select('j.id as job_post_id', 'j.title', 'c.id as candidate_id', 'c.candidate_code', 'c.first_name', 'c.last_name',
                'c.qualification', 'c.district', 'c.state', 'c.skills', 'c.experience_type', 'c.availability', 'c.training_course',
                'r.unlocked_at', 'r.shortlisted_at', 's.created_at as rejected_at', 'a.status as application_status', 'a.updated_at as application_updated_at',
                'i.status as interview_status', 'i.scheduled_at', 'i.updated_at as interview_updated_at',
                'p.status as placement_status', 'p.joined_on', 'p.updated_at as placement_updated_at')
            ->get()->map(function ($row) {
                $status = 'shortlisted';
                $date = $row->shortlisted_at ?: $row->application_updated_at;
                if ($row->joined_on || $row->placement_status === 'joined') {
                    $status = 'joined'; $date = $row->joined_on ?: $row->placement_updated_at;
                } elseif ($row->rejected_at || $row->placement_status === 'rejected' || $row->application_status === 'rejected' || $row->interview_status === 'rejected') {
                    $status = 'rejected';
                    $date = $row->rejected_at ?: ($row->placement_status === 'rejected' ? $row->placement_updated_at : ($row->interview_status === 'rejected' ? $row->interview_updated_at : $row->application_updated_at));
                } elseif (in_array($row->placement_status, ['selected', 'joining_pending']) || in_array($row->interview_status, ['completed', 'selected'])) {
                    $status = 'interviewed'; $date = $row->interview_updated_at ?: $row->placement_updated_at;
                } elseif (in_array($row->interview_status, ['scheduled', 'confirmed'])) {
                    $status = 'interview_scheduled'; $date = $row->scheduled_at;
                } elseif (!$row->shortlisted_at && $row->application_status !== 'shortlisted') {
                    return null;
                }
                $result = collect((array) $row)->only(['job_post_id', 'title', 'candidate_id', 'candidate_code', 'first_name', 'last_name', 'qualification', 'district', 'state', 'skills', 'experience_type', 'availability', 'training_course', 'unlocked_at'])->all();
                return [...$result, 'status' => $status, 'can_review_again' => $status === 'rejected' && (bool) $row->rejected_at,
                    'status_date' => $date ? Carbon::parse($date, 'UTC')->setTimezone('Asia/Kolkata')->format('Y-m-d') : null,
                    'status_month' => $date ? Carbon::parse($date, 'UTC')->setTimezone('Asia/Kolkata')->format('Y-m') : null];
            })->filter()->sortByDesc('status_date')->values();
    }
}
