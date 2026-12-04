<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    public function show(Request $request)
    {
        app(WhatsAppController::class)->admin($request);
        $days = (int) ($request->validate(['days' => 'nullable|integer|in:7,30,90'])['days'] ?? 30);
        if (!$days) $days = 30;
        $today = now('Asia/Kolkata')->startOfDay();
        $start = $today->copy()->subDays($days - 1)->utc();
        $centers = DB::table('training_centers')->whereNull('deleted_at');
        $pending = (clone $centers)->where(fn ($q) => $q->where('status', 'pending')->orWhere(fn ($q) => $q->where('status', 'active')->whereNull('verified_at')))->count();
        $candidates = DB::table('candidates')->whereNull('deleted_at')->where(fn ($q) => $q->whereNull('call_status')->orWhere('call_status', '!=', 'not_looking'));
        $applications = DB::table('applications as a')->join('candidates as c', 'c.id', '=', 'a.candidate_id')->join('job_posts as j', 'j.id', '=', 'a.job_post_id')->whereNull('c.deleted_at')->where(fn ($q) => $q->whereNull('c.call_status')->orWhere('c.call_status', '!=', 'not_looking'));
        $interviews = (clone $applications)->join('interviews as i', 'i.application_id', '=', 'a.id');
        $placements = (clone $applications)->join('placement_outcomes as p', 'p.application_id', '=', 'a.id');
        $joined = (clone $placements)->where('p.status', 'joined')->whereBetween('p.joined_on', [$start->copy()->timezone('Asia/Kolkata')->toDateString(), $today->toDateString()])->distinct()->count('c.id');
        $batches = DB::table('training_batches as b')->join('training_centers as tc', 'tc.id', '=', 'b.training_center_id')->whereNull('tc.deleted_at')->whereNotIn('b.status', ['cancelled','completed'])->whereBetween('b.ends_on', [$today->toDateString(), $today->copy()->addDays(29)->toDateString()]);
        $batchRows = (clone $batches)->orderBy('b.ends_on')->limit(5)->get(['b.id','b.code','b.job_role','b.ends_on','b.status','tc.name as center','tc.district'])->map(function ($b) use ($candidates) {
            $b->students = (clone $candidates)->where('training_batch_id', $b->id)->count();
            $b->ready = (clone $candidates)->where('training_batch_id', $b->id)->where('training_status', 'Completed')->where('availability', 'Yes')->count();
            return $b;
        });
        $scheduled = (clone $interviews)->whereIn('i.status', ['scheduled','confirmed'])->where('i.scheduled_at', '>=', now());
        $unconfirmed = (clone $scheduled)->where('i.status', 'scheduled')->where(fn ($q) => $q->whereNull('i.attendance_response')->orWhere('i.attendance_response', '!=', 'confirmed'))->count();
        $followups = DB::table('candidate_followups as f')->join('candidates as c','c.id','=','f.candidate_id')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))->where('f.status','open')->where('f.due_at','<=',now())->count();
        $pendingJoins = (clone $placements)->whereIn('p.status',['selected','joining_pending'])->whereNull('p.joined_on')->count();
        $pendingStudents = (clone $placements)->whereIn('p.status',['selected','joining_pending'])->whereNull('p.joined_on')->distinct()->count('c.id');
        $jobs = DB::table('job_posts')->whereNull('deleted_at');
        return response()->json([
            'updated_at' => now()->toIso8601String(),
            'summary' => ['centers' => (clone $centers)->count(), 'pending_centers' => $pending, 'pending_employers' => DB::table('employers')->whereNull('deleted_at')->where('status', 'pending')->count(), 'batches' => (clone $batches)->count(), 'jobs' => (clone $jobs)->where('created_at','>=',$start)->count(), 'interviews' => (clone $scheduled)->count(), 'joined' => $joined],
            'batches' => $batchRows,
            'actions' => ['interviews' => $unconfirmed, 'followups' => $followups, 'joining' => $pendingJoins],
            'pipeline' => [
                ['name'=>'Job ready','value'=>(clone $candidates)->where('training_status','Completed')->where('availability','Yes')->count(),'url'=>'/admin/candidates'],
                ['name'=>'Applied','value'=>(clone $applications)->where('a.created_at','>=',$start)->distinct()->count('c.id'),'url'=>'/admin/matching?days='.$days],
                ['name'=>'Interviewed','value'=>(clone $interviews)->where('i.status','completed')->where('i.scheduled_at','>=',$start)->distinct()->count('c.id'),'url'=>'/admin/interviews?status=completed&days='.$days],
                ['name'=>'Selected / pending joining','value'=>$pendingStudents,'url'=>'/admin/joining?queue=pending'],
                ['name'=>'Joined','value'=>$joined,'url'=>'/admin/joining?status=joined&days='.$days],
            ],
        ])->header('Cache-Control', 'no-store, private');
    }
}
