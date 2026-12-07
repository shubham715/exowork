<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class EmployerInterviewPipelineController extends Controller {
 public function select(Request $request) {
  $employer=app(EmployerWorkspaceController::class)->employer($request);
  abort_unless($employer->status==='verified',403);
  $data=$request->validate(['interview_ids'=>'required|array|min:1|max:100','interview_ids.*'=>'required|integer|distinct','expected_joining_on'=>'required|date_format:Y-m-d|after_or_equal:'.now('Asia/Kolkata')->toDateString()]);
  DB::transaction(function()use($data,$employer,$request){
   $rows=DB::table('interviews as i')->join('applications as a','a.id','=','i.application_id')->join('job_posts as j','j.id','=','a.job_post_id')->join('candidates as c','c.id','=','a.candidate_id')
    ->where('j.employer_id',$employer->id)->whereNull('j.deleted_at')->whereNull('c.deleted_at')->where('c.profile_status','active')->whereIn('i.id',$data['interview_ids'])->select('i.*')->lockForUpdate()->get();
   abort_unless($rows->count()===count($data['interview_ids']),404,'Some interviews are unavailable in your workspace.');
   foreach($rows as $row) {
    $placement=DB::table('placement_outcomes')->where('application_id',$row->application_id)->lockForUpdate()->first();
    // Repeating the same selection is harmless; joined outcomes can never be moved backwards.
    if($placement && in_array($placement->status,['selected','joining_pending','joined'])) continue;
    abort_unless(in_array($row->status,['scheduled','confirmed','completed']) && $row->attendance_response==='confirmed'
      && ($row->status==='completed' || $row->scheduled_at<=now()->toDateTimeString()),422,'Only accepted interviews that have taken place can move to selection.');
    abort_if($placement && $placement->status==='rejected',422,'A rejected outcome must be reviewed before recording selection.');
    DB::table('interviews')->where('id',$row->id)->update(['status'=>'completed','updated_at'=>now()]);
    DB::table('applications')->where('id',$row->application_id)->update(['status'=>'selected','updated_at'=>now()]);
    DB::table('placement_outcomes')->insert(['application_id'=>$row->application_id,'status'=>'selected','offered_on'=>now('Asia/Kolkata')->toDateString(),'expected_joining_on'=>$data['expected_joining_on'],'verified_at'=>now(),'verified_by_user_id'=>$request->user()->id,'created_at'=>now(),'updated_at'=>now()]);
    DB::table('audit_logs')->insert(['actor_user_id'=>$request->user()->id,'action'=>'employer.interview_selected','subject_type'=>'interview','subject_id'=>$row->id,'changes'=>json_encode(['status'=>'selected','expected_joining_on'=>$data['expected_joining_on']]),'ip_address'=>$request->ip(),'created_at'=>now()]);
   }
  });
  return response()->json(['message'=>'Candidates moved to Selections & joining.','destination'=>'/employer/joining']);
 }
}
