<?php
namespace App\Services;
class InterviewInvitationTemplate {
 public static function supported(array $template): bool {
  $spec=WhatsAppTemplateCatalog::get('interview_invitation');
  $components=$template['components']??[];
  $body=collect($components)->firstWhere('type','BODY');$buttons=collect($components)->firstWhere('type','BUTTONS');
  return ($template['name']??'')===$spec['name'] && ($template['category']??'')==='UTILITY' && count($components)===2
   && ($body['text']??'')===$spec['body'] && array_map(fn($b)=>['type'=>strtoupper($b['type']??''),'text'=>$b['text']??''],$buttons['buttons']??[])===$spec['buttons'];
 }
}
