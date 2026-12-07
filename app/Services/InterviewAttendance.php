<?php
namespace App\Services;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
class InterviewAttendance {
 public function respond(int $candidate,int $interview,string $status,string $source,?int $timestamp=null): bool {
  return DB::transaction(function()use($candidate,$interview,$status,$source,$timestamp){
   $row=DB::table('interviews as i')->join('applications as a','a.id','=','i.application_id')->join('job_posts as j','j.id','=','a.job_post_id')->join('employers as e','e.id','=','j.employer_id')
    ->where('a.candidate_id',$candidate)->where('i.id',$interview)->whereNull('j.deleted_at')->whereNull('e.deleted_at')->where('e.status','verified')->select('i.*')->lockForUpdate()->first();
   if(!$row || !in_array($row->status,['scheduled','confirmed']) || $row->scheduled_at<=now()->toDateTimeString() || !in_array($status,['confirmed','cannot_attend','needs_help'])) return false;
   $when=$timestamp?Carbon::createFromTimestampUTC($timestamp):now();
   if($when->gt(now()->addMinutes(5)) || ($row->attendance_responded_at && $when->lt(Carbon::parse($row->attendance_responded_at,'UTC')))) return false;
   // An authenticated portal response takes priority over delayed WhatsApp webhooks.
   if($source==='whatsapp' && $row->attendance_source==='portal') return false;
   DB::table('interviews')->where('id',$row->id)->update(['attendance_response'=>$status,'attendance_responded_at'=>$when,'attendance_source'=>$source,'updated_at'=>now()]);
   return true;
  });
 }
 public function whatsapp(string $provider,string $account,string $sender,?string $context,string $postback,string $text,int $timestamp): string {
  $local=str_starts_with($sender,(string)config('whatsapp.default_country_code'))?substr($sender,strlen((string)config('whatsapp.default_country_code'))):$sender;
  $candidate=DB::table('candidates')->whereNull('deleted_at')->where('profile_status','active')->where('whatsapp_consent',true)->whereIn('whatsapp',[$sender,'+'.$sender,$local])->first();
  if(!$candidate || DB::table('whatsapp_opt_outs')->where('recipient',$sender)->exists()) return 'needs_review';
  $messageId=null;$answer=null;
  if(preg_match('/^exowork:interview:(\d+):(yes|no)$/',$postback,$m)) {$messageId=(int)$m[1];$answer=$m[2];}
  elseif($context && in_array(mb_strtoupper(trim($text)),['YES','NO','YES, I CAN ATTEND','CANNOT ATTEND'])) $answer=in_array(mb_strtoupper(trim($text)),['YES','YES, I CAN ATTEND'])?'yes':'no';
  if(!$answer) return 'needs_review';
  $messages=DB::table('whatsapp_messages')->where('provider',$provider)->where('provider_account_id',$account)->where('candidate_id',$candidate->id)->where('recipient',$sender)->where('source','employer_interview_invite')->whereIn('status',['submitting','unknown','accepted','sent','delivered','read']);
  if($messageId) $messages->where('id',$messageId);
  else {
   $alias=DB::table('whatsapp_provider_aliases')->where('account_id',$account)->where('meta_message_id',$context)->value('provider_message_id');
   $messages->whereIn('provider_message_id',array_filter([$context,$alias]));
  }
  $original=$messages->first();
  if(!$original || $timestamp<Carbon::parse($original->created_at,'UTC')->timestamp || $timestamp>now()->addMinutes(5)->timestamp) return 'needs_review';
  if($messageId && $context) {
   $alias=DB::table('whatsapp_provider_aliases')->where('account_id',$account)->where('meta_message_id',$context)->value('provider_message_id');
   if(!in_array($original->provider_message_id,[$context,$alias],true)) return 'needs_review';
  }
  $recipient=DB::table('employer_shortlist_event_recipients')->where('message_id',$original->id)->first();
  $interview=$recipient?->interview_id?DB::table('interviews')->find($recipient->interview_id):null;
  if(!$interview || (string)Carbon::parse($interview->scheduled_at,'UTC')->timestamp!==(explode(':',$original->event_key??'')[2]??'')) return 'needs_review';
  return $recipient?->interview_id && $this->respond($candidate->id,$recipient->interview_id,$answer==='yes'?'confirmed':'cannot_attend','whatsapp',$timestamp) ? ($answer==='yes'?'interview_accepted':'interview_declined') : 'needs_review';
 }
}
