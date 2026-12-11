<?php
// Exit codes only: credentials must never appear in process output or logs.
require __DIR__.'/../vendor/autoload.php';
$app=require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
app(App\Services\CommunicationSettings::class)->apply();
exit(app()->environment('local') && config('whatsapp.enabled') && !app(App\Services\WhatsAppCloud::class)->missing() ? 0 : 3);
