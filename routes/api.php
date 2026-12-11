<?php

use App\Http\Controllers\Api\CandidateRegistrationController;
use App\Http\Controllers\Api\CandidateDraftController;
use App\Http\Controllers\Api\MasterDataController;
use Illuminate\Support\Facades\Route;

Route::get('/webhooks/whatsapp', [\App\Http\Controllers\WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [\App\Http\Controllers\WhatsAppWebhookController::class, 'receive']);
Route::post('/webhooks/gupshup', [\App\Http\Controllers\GupshupWebhookController::class, 'receive']);
Route::match(['get', 'post'], '/cron/whatsapp', \App\Http\Controllers\WhatsAppHttpCronController::class);

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'application' => config('app.name'),
    ]);
});

Route::get('/master-data', [MasterDataController::class, 'index']);
Route::get('/master-data/district-options', [MasterDataController::class, 'districtOptions']);
Route::get('/master-data/states/{slug}/districts', [MasterDataController::class, 'districts']);

Route::post('/candidates', [CandidateRegistrationController::class, 'store'])->middleware('web')
    ->middleware('throttle:10,1,candidate-submit:');

Route::prefix('candidate-drafts')->middleware('throttle:30,1,candidate-drafts:')->group(function () {
    Route::post('/', [CandidateDraftController::class, 'store']);
    Route::get('/{token}', [CandidateDraftController::class, 'show']);
    Route::delete('/{token}', [CandidateDraftController::class, 'destroy']);
});

Route::get('/candidate-invite', function (\Illuminate\Http\Request $request) {
    $center = \App\Services\CenterInvite::resolve((string) $request->query('token'));
    return response()->json(['valid' => true]);
})->middleware('throttle:30,1,candidate-invite:');
