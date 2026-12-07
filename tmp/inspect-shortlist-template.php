<?php
require __DIR__.'/../vendor/autoload.php';
$app=require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
app(App\Services\CommunicationSettings::class)->apply();
$rows=Illuminate\Support\Facades\DB::table('whatsapp_templates')->whereIn('system_key',['shortlist_event','interview_scheduled','interview_availability'])->get(['system_key','name','meta_status','review_status']);
echo json_encode(['templates'=>$rows,'event_schema_installed'=>Illuminate\Support\Facades\Schema::hasTable('employer_shortlist_events'),'http_cron_enabled'=>config('whatsapp.http_cron_enabled')],JSON_PRETTY_PRINT);
