<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminReportController extends Controller
{
    public function index(Request $request)
    {
        app(WhatsAppController::class)->admin($request);
        abort_unless($request->user()->hasPermission('reports.view'),403);
        $filters=$request->validate(['days'=>'nullable|integer|in:7,30,90,365','center_id'=>'nullable|integer|min:1','employer_id'=>'nullable|integer|min:1','job_id'=>'nullable|integer|min:1']);
        $days=(int)($filters['days']??30);
        $end=now('Asia/Kolkata')->endOfDay();$start=$end->copy()->startOfDay()->subDays($days-1);
        $applications=DB::table('applications as a')->join('candidates as c','c.id','=','a.candidate_id')->join('job_posts as j','j.id','=','a.job_post_id')->join('employers as e','e.id','=','j.employer_id')->whereNull('c.deleted_at')->whereNull('j.deleted_at')->whereNull('e.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))
            ->when($filters['center_id']??null,fn($q,$id)=>$q->where('c.training_center_id',$id))->when($filters['employer_id']??null,fn($q,$id)=>$q->where('j.employer_id',$id))->when($filters['job_id']??null,fn($q,$id)=>$q->where('j.id',$id));
        $candidates=DB::table('candidates as c')->whereNull('c.deleted_at')->where(fn($q)=>$q->whereNull('c.call_status')->orWhere('c.call_status','!=','not_looking'))->when($filters['center_id']??null,fn($q,$id)=>$q->where('c.training_center_id',$id));
        if(!empty($filters['employer_id'])||!empty($filters['job_id'])) $candidates->whereIn('c.id',(clone $applications)->select('c.id'));
        $interviews=(clone $applications)->join('interviews as i','i.application_id','=','a.id')->whereBetween('i.scheduled_at',[$start->copy()->utc(),$end->copy()->utc()]);
        $placements=(clone $applications)->join('placement_outcomes as p','p.application_id','=','a.id');
        $joined=(clone $placements)->where('p.status','joined')->whereBetween('p.joined_on',[$start->toDateString(),$end->toDateString()]);
        $selected=(clone $placements)->whereIn('p.status',['selected','joining_pending','joined'])->whereBetween('p.updated_at',[$start->copy()->utc(),$end->copy()->utc()]);
        $byCenter=fn($query)=>$query->selectRaw('c.training_center_id as center_id, count(distinct c.id) as total')->groupBy('c.training_center_id');
        $centers=DB::table('training_centers as tc')->whereNull('tc.deleted_at')->when($filters['center_id']??null,fn($q,$id)=>$q->where('tc.id',$id))
            ->leftJoinSub($byCenter((clone $candidates)->where('c.availability','Yes')),'av','av.center_id','=','tc.id')
            ->leftJoinSub($byCenter(clone $interviews),'iv','iv.center_id','=','tc.id')
            ->leftJoinSub($byCenter(clone $selected),'sl','sl.center_id','=','tc.id')
            ->leftJoinSub($byCenter(clone $joined),'jn','jn.center_id','=','tc.id')
            ->select('tc.id','tc.name','tc.code')->selectRaw('coalesce(av.total,0) as available, coalesce(iv.total,0) as interviews, coalesce(sl.total,0) as selected, coalesce(jn.total,0) as joined')->orderBy('tc.name')->get();
        return response()->json([
            'period'=>['from'=>$start->toDateString(),'to'=>$end->toDateString()],
            'summary'=>['registered'=>(clone $candidates)->whereBetween('c.created_at',[$start->copy()->utc(),$end->copy()->utc()])->count(),'applied'=>(clone $applications)->whereBetween('a.created_at',[$start->copy()->utc(),$end->copy()->utc()])->distinct()->count('c.id'),'interviews'=>(clone $interviews)->distinct()->count('c.id'),'joined'=>(clone $joined)->distinct()->count('c.id')],
            'centers'=>$centers,
            'options'=>['centers'=>DB::table('training_centers')->whereNull('deleted_at')->orderBy('name')->get(['id','name']),'employers'=>DB::table('employers')->whereNull('deleted_at')->orderBy('name')->get(['id','name']),'jobs'=>DB::table('job_posts')->whereNull('deleted_at')->orderBy('title')->get(['id','title','employer_id'])],
        ])->header('Cache-Control','no-store, private');
    }
}
