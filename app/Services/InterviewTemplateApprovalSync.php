<?php
namespace App\Services;
use Illuminate\Support\Facades\{Cache,DB};

class InterviewTemplateApprovalSync {
    public function refresh(WhatsAppCloud $cloud): void {
        // Only templates explicitly enabled by the administrator are eligible.
        $templates=DB::table('whatsapp_templates')->whereIn('system_key',['interview_invitation','interview_scheduled'])
            ->where('review_status','approved')->where('meta_status','!=','APPROVED')->where('account_id',$cloud->accountId())->get();
        if($templates->isEmpty() || $cloud->missing()) return;
        $key='whatsapp:interview-template-approval:'.hash('sha256',config('whatsapp.provider').':'.$cloud->accountId());
        if(!Cache::add($key,true,60)) return;
        try {$remote=collect($cloud->manageTemplates());} catch (\Throwable $e) {return;}
        foreach($templates as $saved) {
            $spec=WhatsAppTemplateCatalog::get($saved->system_key);
            $template=$remote->first(fn($t)=>$t['name']===$saved->name && $t['language']===$saved->language);
            if(!$template) continue;
            $body=collect($template['components']??[])->firstWhere('type','BODY')['text']??'';
            $supported=$saved->system_key==='interview_invitation'?InterviewInvitationTemplate::supported($template)
                :(config('whatsapp.provider')==='gupshup'?($template['supported']??false):count($template['components']??[])===1);
            $matches=$saved->name===$spec['name'] && $saved->body===$spec['body'] && $body===$spec['body'] && $template['category']===$spec['category'] && ($template['parameter_format']??'POSITIONAL')==='POSITIONAL' && $supported;
            $status=$template['status']==='APPROVED'&&!$matches?'CONTENT_MISMATCH':$template['status'];
            // A concurrent admin disable or account/content change wins over this refresh.
            DB::table('whatsapp_templates')->where('id',$saved->id)->where('review_status','approved')->where('account_id',$cloud->accountId())->where('name',$saved->name)->where('body',$saved->body)->update([
                'meta_status'=>$status,'meta_id'=>$template['id']??$saved->meta_id,'synced_at'=>now(),'updated_at'=>now(),
                ...($status==='CONTENT_MISMATCH'?['review_status'=>'pending']:[]),
            ]);
        }
    }
}
