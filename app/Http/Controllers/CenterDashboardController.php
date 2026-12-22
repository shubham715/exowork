<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CenterDashboardController extends Controller
{
    public function identity(Request $request): JsonResponse
    {
        $center = DB::table('organization_memberships as m')
            ->join('training_centers as c', 'c.id', '=', 'm.training_center_id')
            ->leftJoin('training_partners as p', 'p.id', '=', 'c.training_partner_id')
            ->where('m.user_id', $request->user()->id)->where('m.status', 'active')
            ->whereNull('c.deleted_at')
            ->select('c.name', 'c.code', 'c.status', 'c.verified_at', DB::raw('coalesce(p.name, c.name) as org_name'))->first();
        abort_unless($center, 403, 'No active training center membership.');
        if ($center->status === 'active' && !$center->verified_at) $center->status = 'pending';
        $words = preg_split('/\s+/', trim($center->name));
        $center->initials = strtoupper(implode('', array_map(fn ($word) => mb_substr($word, 0, 1), array_slice($words, 0, 2))));
        return response()->json(['center' => $center]);
    }

    public function show(Request $request): JsonResponse
    {
        $membership = DB::table('organization_memberships as m')
            ->join('training_centers as c', 'c.id', '=', 'm.training_center_id')
            ->leftJoin('training_partners as p', 'p.id', '=', 'c.training_partner_id')
            ->where('m.user_id', $request->user()->id)
            ->where('m.status', 'active')
            ->whereNull('c.deleted_at')
            ->select('c.id', 'c.name', 'c.code', 'c.status', 'c.verified_at', 'c.placement_commitment_percent', 'c.training_partner_id', 'p.name as partner_name')
            ->first();

        abort_unless($membership, 403, 'No active training center membership.');

        $candidates = DB::table('candidates')->where(fn ($q) => $q->whereNull('call_status')->orWhere('call_status', '!=', 'not_looking'))->where('training_center_id', $membership->id)->whereNull('deleted_at');
        $now = now();
        $tomorrowStart = now('Asia/Kolkata')->startOfDay()->addDay()->utc();
        $tomorrowEnd = $tomorrowStart->copy()->addDay()->subSecond();

        $interviews = DB::table('interviews as i')
            ->join('applications as a', 'a.id', '=', 'i.application_id')
            ->join('candidates as c', 'c.id', '=', 'a.candidate_id')
            ->where('c.training_center_id', $membership->id)
            ->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->where('i.scheduled_at', '>=', $now)
            ->whereNotIn('i.status', ['cancelled', 'completed', 'selected', 'rejected', 'no_show']);

        $joined = DB::table('placement_outcomes as po')
            ->join('applications as a', 'a.id', '=', 'po.application_id')
            ->join('candidates as c', 'c.id', '=', 'a.candidate_id')
            ->where('c.training_center_id', $membership->id)
            ->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->whereNotNull('po.joined_on');

        $pendingJoins = DB::table('placement_outcomes as po')
            ->join('applications as a', 'a.id', '=', 'po.application_id')
            ->join('candidates as c', 'c.id', '=', 'a.candidate_id')
            ->where('c.training_center_id', $membership->id)
            ->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->whereNull('po.joined_on')
            ->whereIn('po.status', ['selected', 'offered', 'joining_pending']);

        $totalCandidates = (clone $candidates)->count();
        $availableCandidates = (clone $candidates)->where('availability', 'Yes')->count();
        $batchCount = DB::table('training_batches')->where('training_center_id', $membership->id)->count();
        $readyPool = (clone $candidates)->where('availability', 'Yes')->where('training_status', 'Completed')->count();

        $batches = DB::table('training_batches as b')
            ->leftJoin('candidates as c', function ($join) use ($membership) {
                $join->on('c.training_batch_id', '=', 'b.id')->where('c.training_center_id', $membership->id)->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'));
            })
            ->where('b.training_center_id', $membership->id)
            ->where('b.status', '!=', 'cancelled')
            ->groupBy('b.id', 'b.code', 'b.job_role', 'b.starts_on', 'b.ends_on', 'b.capacity', 'b.status')
            ->orderByRaw("case when b.ends_on >= ? and b.status != 'completed' then 0 else 1 end", [now('Asia/Kolkata')->toDateString()])
            ->orderByRaw('case when b.ends_on is null then 1 else 0 end')
            ->orderBy('b.ends_on')
            ->limit(5)
            ->get([
                'b.id', 'b.code', 'b.job_role', 'b.starts_on', 'b.ends_on', 'b.capacity', 'b.status',
                DB::raw('count(distinct c.id) as candidate_count'),
                DB::raw("sum(case when c.training_status = 'Completed' and c.availability = 'Yes' then 1 else 0 end) as ready_count"),
            ])
            ->map(function ($batch) {
                $batch->candidate_count = (int) $batch->candidate_count;
                $batch->ready_count = (int) $batch->ready_count;
                $batch->readiness_percent = $batch->candidate_count ? (int) round($batch->ready_count / $batch->candidate_count * 100) : 0;
                return $batch;
            });

        $supply = DB::table('candidates as c')->join('training_batches as b', 'b.id', '=', 'c.training_batch_id')
            ->where('c.training_center_id', $membership->id)->where('b.training_center_id', $membership->id)->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'))
            ->whereNotIn('b.status', ['cancelled', 'completed'])
            ->whereBetween('b.ends_on', [now('Asia/Kolkata')->toDateString(), now('Asia/Kolkata')->addDays(29)->toDateString()])
            ->selectRaw("coalesce(nullif(c.preferred_industry, ''), 'Other') as industry, count(*) as candidates")
            ->groupBy('industry')->orderByDesc('candidates')->get()
            ->map(fn ($row) => ['industry' => $row->industry, 'candidates' => (int) $row->candidates]);
        $open = \App\Services\OpenJobs::query();
        $demand = (clone $open)->groupBy('j.industry')->orderByDesc('positions')
            ->get(['j.industry', DB::raw('sum(j.openings) as positions')]);
        $jobs = (clone $open)->orderByDesc('j.published_at')->limit(4)
            ->get(['j.id','j.title','j.industry','j.district','j.state','j.openings','j.application_deadline','e.name as employer_name']);
        $applied = DB::table('applications')->whereIn('candidate_id', (clone $candidates)->select('id'))
            ->distinct()->count('candidate_id');
        $scheduled = (clone $interviews)->join('job_posts as j', 'j.id', '=', 'a.job_post_id')
            ->orderBy('i.scheduled_at')->limit(4)->get(['i.id','i.scheduled_at','c.first_name','c.last_name','c.batch_code','j.title']);

        return response()->json([
            'center' => $membership,
            'scheduled' => $scheduled,
            'demand' => $demand,
            'metrics' => [
                'jobs' => $open->count(),
                'enrolled' => (clone $candidates)->whereNotNull('training_batch_id')->count(),
                'applied' => $applied,
                'candidates' => $totalCandidates,
                'available' => $availableCandidates,
                'batches' => $batchCount,
                'interviews' => (clone $interviews)->distinct()->count('c.id'),
                'interviews_tomorrow' => (clone $interviews)->whereBetween('i.scheduled_at', [$tomorrowStart, $tomorrowEnd])->distinct()->count('c.id'),
                'joined' => (clone $joined)->distinct()->count('c.id'),
                'pending_joins' => (clone $pendingJoins)->distinct()->count('c.id'),
                'incomplete_profiles' => (clone $candidates)->where(function ($query) {
                    $query->whereNull('resume_path')->orWhereNull('terms_accepted_at')->orWhereNull('privacy_accepted_at');
                })->count(),
                'ready_pool' => $readyPool,
            ],
            'batches' => $batches,
            'supply' => $supply,
            'jobs' => $jobs,
        ]);
    }
}

