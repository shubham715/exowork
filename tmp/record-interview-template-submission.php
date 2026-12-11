<?php
require __DIR__.'/../vendor/autoload.php';
$app=require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$spec=App\Services\WhatsAppTemplateCatalog::get('interview_invitation');
$updated=Illuminate\Support\Facades\DB::table('whatsapp_templates')->where('system_key','interview_invitation')->where('name',$spec['name'])->where('body',$spec['body'])->update(['meta_id'=>'3fbb507e-36e5-40bd-8604-fe0ea32c3c21','meta_status'=>'PENDING','account_id'=>'bcd032f4-5e7b-4929-9945-9f731b7a3af0','review_status'=>'pending','synced_at'=>now(),'updated_at'=>now()]);
echo json_encode(['updated'=>$updated,'template'=>$spec['name'],'status'=>'PENDING','sending_enabled'=>false]);
