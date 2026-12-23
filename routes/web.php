<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthSessionController;
use App\Http\Controllers\AccountCodeController;
use App\Http\Controllers\ProfilePasswordController;
use App\Http\Controllers\CenterCandidateController;
use App\Http\Controllers\AdminMasterDataController;
use App\Http\Controllers\CandidateSessionController;
use App\Http\Controllers\CandidateProfileController;
use App\Http\Controllers\AdminTrainingCenterController;
use App\Http\Controllers\TrainingCenterRegistrationController;
use App\Http\Controllers\CenterDashboardController;
use App\Http\Controllers\WebsiteSeoController;

Route::get('/auth/impersonation', [\App\Http\Controllers\ImpersonationController::class, 'status']);
Route::post('/auth/impersonation/start', [\App\Http\Controllers\ImpersonationController::class, 'start'])->middleware(['auth:web', 'throttle:10,1'])->block();
Route::post('/auth/impersonation/stop', [\App\Http\Controllers\ImpersonationController::class, 'stop'])->middleware('throttle:20,1')->block();

Route::match(['get', 'post', 'delete'], '/auth/candidate-progress/photo', [\App\Http\Controllers\Api\CandidateDraftController::class, 'photo'])->middleware('throttle:90,1,candidate-photo:')->block();
Route::match(['get', 'put', 'delete'], '/auth/candidate-progress', [\App\Http\Controllers\Api\CandidateDraftController::class, 'progress'])->middleware('throttle:90,1,candidate-progress:')->block();

Route::get('/auth/csrf-token', function () {
    return response()->json(['csrf_token' => csrf_token()])
        ->header('Cache-Control', 'no-store, private');
});

Route::view('/reset-password/{token}', 'app')->name('password.reset');
Route::post('/auth/employer/password/email', [\App\Http\Controllers\EmployerPasswordController::class, 'email'])->middleware('throttle:5,1');
Route::post('/auth/employer/password/reset', [\App\Http\Controllers\EmployerPasswordController::class, 'reset'])->middleware('throttle:5,1');
Route::middleware('auth:web,candidate')->prefix('auth/profile-password')->group(function () {
    Route::get('/', [ProfilePasswordController::class, 'show']);
    Route::post('/code', [ProfilePasswordController::class, 'send'])->middleware('throttle:phone-code-send')->block(30, 5);
    Route::put('/', [ProfilePasswordController::class, 'update'])->middleware('throttle:10,1,profile-password:')->block();
});
Route::post('/auth/account-code/send', [AccountCodeController::class, 'send'])->middleware('throttle:phone-code-send')->block(30, 5);
Route::post('/auth/account-code/verify', [AccountCodeController::class, 'verify'])->middleware('throttle:15,1,account-code-verify:')->block();
Route::post('/auth/account-code/reset', [AccountCodeController::class, 'reset'])->middleware('throttle:10,1,account-code-reset:')->block();
Route::post('/auth/register/employer', [\App\Http\Controllers\EmployerWorkspaceController::class, 'register'])->middleware('throttle:public-registration');

Route::get('/auth/settings', [\App\Http\Controllers\PhoneAuthController::class, 'settings']);
Route::get('/auth/registration-session', [\App\Http\Controllers\PhoneAuthController::class, 'registrationSession'])->middleware('throttle:60,1,registration-session:');
Route::post('/auth/otp/send', [\App\Http\Controllers\PhoneAuthController::class, 'send'])->middleware('throttle:phone-code-send');
Route::post('/auth/otp/verify', [\App\Http\Controllers\PhoneAuthController::class, 'verify'])->middleware('throttle:15,1,otp-verify:');
Route::post('/auth/otp/status', [\App\Http\Controllers\PhoneAuthController::class, 'status'])->middleware('throttle:120,1,otp-status:');
Route::match(['get','put'], '/admin-api/authentication', [\App\Http\Controllers\PhoneAuthController::class, 'admin'])->middleware('auth:web');
Route::post('/admin-api/test-phone-account/check', [\App\Http\Controllers\TestPhoneAccountController::class, 'check'])->middleware(['auth:web', 'throttle:60,1,test-phone-check:']);
Route::patch('/admin-api/test-phone-account', [\App\Http\Controllers\TestPhoneAccountController::class, 'update'])->middleware(['auth:web', 'throttle:5,1,test-phone-account:']);

Route::post('/auth/login', [AuthSessionController::class, 'store'])->middleware('throttle:10,1');
Route::post('/auth/register/training-center', [TrainingCenterRegistrationController::class, 'store'])->middleware('throttle:public-registration');
Route::post('/auth/logout', [AuthSessionController::class, 'destroy']);
Route::post('/support-api/requests', [\App\Http\Controllers\SupportRequestController::class, 'store'])
    ->middleware(['auth:web,candidate', 'throttle:5,1']);
Route::middleware('auth:web')->group(function () {
    Route::get('/admin-api/backend-members', [\App\Http\Controllers\BackendMemberController::class, 'index']);
    Route::post('/admin-api/backend-members', [\App\Http\Controllers\BackendMemberController::class, 'save']);
    Route::put('/admin-api/backend-members/{id}', [\App\Http\Controllers\BackendMemberController::class, 'save'])->whereNumber('id');
    Route::get('/admin-api/backend-members/stats', [\App\Http\Controllers\BackendMemberController::class, 'stats']);
    Route::get('/backend-api/identity', [\App\Http\Controllers\BackendMemberController::class, 'identity']);
    Route::get('/backend-api/candidates/{code}', [\App\Http\Controllers\BackendMemberController::class, 'detail']);
    Route::get('/backend-api/{type}', [\App\Http\Controllers\BackendMemberController::class, 'listing'])->whereIn('type', ['candidates', 'employers', 'jobs']);
    Route::post('/backend-api/candidates/{code}/calls', [\App\Http\Controllers\BackendMemberController::class, 'call'])->middleware('throttle:60,1');
});
Route::middleware('auth:web')->group(function () {
    Route::get('/admin-api/website-seo', [WebsiteSeoController::class, 'index']);
    Route::post('/admin-api/website-seo', [WebsiteSeoController::class, 'save']);
    Route::put('/admin-api/website-seo/{name}', [WebsiteSeoController::class, 'saveCrawler'])
        ->where('name', 'robots\.txt|llms\.txt');

    Route::post('/admin-api/company-logos', [\App\Http\Controllers\HomepageDiscoveryController::class, 'saveLogo']);
    Route::delete('/admin-api/company-logos/{id}', [\App\Http\Controllers\HomepageDiscoveryController::class, 'deleteLogo'])->whereNumber('id');
    Route::post('/admin-api/hero-slides', [\App\Http\Controllers\HeroSlideController::class, 'save']);
    Route::post('/admin-api/hero-slides/{id}', [\App\Http\Controllers\HeroSlideController::class, 'save'])->whereNumber('id');
    Route::delete('/admin-api/hero-slides/{id}', [\App\Http\Controllers\HeroSlideController::class, 'destroy'])->whereNumber('id');
    foreach (['admin-api', 'employer-api'] as $prefix) {
        Route::get("/$prefix/applications/{id}/resume", [\App\Http\Controllers\JobEngagementController::class, 'applicationResume'])->whereNumber('id');
    }
    Route::get('/admin-api/employment', [\App\Http\Controllers\EmploymentWorkflowController::class, 'index']);
    Route::post('/admin-api/employment', [\App\Http\Controllers\EmploymentWorkflowController::class, 'save']);

    Route::get('/admin-api/whatsapp/templates', [\App\Http\Controllers\AdminWhatsAppController::class, 'templates']);
    Route::put('/admin-api/whatsapp/workflow', [\App\Http\Controllers\AdminWhatsAppController::class, 'workflow']);
    Route::post('/admin-api/whatsapp/sync', [\App\Http\Controllers\AdminWhatsAppController::class, 'sync'])->middleware('throttle:10,1');
    Route::patch('/admin-api/whatsapp/templates/{id}/review', [\App\Http\Controllers\AdminWhatsAppController::class, 'review'])->whereNumber('id')->middleware('throttle:10,1');
    Route::post('/admin-api/whatsapp/templates/{id}/submit', [\App\Http\Controllers\AdminWhatsAppController::class, 'submit'])->whereNumber('id')->middleware('throttle:10,1');
    Route::post('/admin-api/whatsapp/templates/{id}/test', [\App\Http\Controllers\AdminWhatsAppController::class, 'test'])->whereNumber('id')->middleware('throttle:10,1');
    Route::get('/admin-api/whatsapp/logs', [\App\Http\Controllers\AdminWhatsAppController::class, 'logs']);
    Route::get('/admin-api/whatsapp/replies', [\App\Http\Controllers\AdminWhatsAppController::class, 'replies']);
    Route::get('/admin-api/whatsapp/logs/{id}', [\App\Http\Controllers\AdminWhatsAppController::class, 'show'])->whereNumber('id');
    Route::post('/admin-api/whatsapp/resend', [\App\Http\Controllers\AdminWhatsAppController::class, 'resend'])->middleware('throttle:10,1');

    Route::get('/admin-api/hiring-settings', [\App\Http\Controllers\AdminJobController::class, 'hiringSettings']);
    Route::put('/admin-api/hiring-settings', [\App\Http\Controllers\AdminJobController::class, 'saveHiringSettings']);
    Route::patch('/admin-api/jobs/{id}/credits', [\App\Http\Controllers\AdminJobController::class, 'credits'])->whereNumber('id');
    Route::get('/admin-api/jobs/editor', [\App\Http\Controllers\AdminJobController::class, 'editor']);
    Route::get('/admin-api/jobs/{id}/editor', [\App\Http\Controllers\AdminJobController::class, 'editor'])->whereNumber('id');
    Route::post('/admin-api/jobs', [\App\Http\Controllers\AdminJobController::class, 'save']);
    Route::put('/admin-api/jobs/{id}', [\App\Http\Controllers\AdminJobController::class, 'save'])->whereNumber('id');
    Route::get('/admin-api/jobs', [\App\Http\Controllers\AdminJobController::class, 'index']);
    Route::patch('/admin-api/jobs/{id}/status', [\App\Http\Controllers\AdminJobController::class, 'status'])->whereNumber('id');
    Route::delete('/admin-api/jobs/{id}', [\App\Http\Controllers\AdminJobController::class, 'destroy'])->whereNumber('id');
    Route::get('/admin-api/data-management/network', [\App\Http\Controllers\AdminDataManagementController::class, 'network']);
    Route::get('/admin-api/data-management', [\App\Http\Controllers\AdminDataManagementController::class, 'index']);
    Route::get('/admin-api/data-management/credentials', [\App\Http\Controllers\AdminDataManagementController::class, 'export']);
    Route::post('/admin-api/data-management/generate', [\App\Http\Controllers\AdminDataManagementController::class, 'generate'])->middleware('throttle:5,1');
    Route::post('/admin-api/data-management/delete', [\App\Http\Controllers\AdminDataManagementController::class, 'destroy']);
    Route::get('/admin-api/communication', [\App\Http\Controllers\AdminCommunicationController::class, 'index']);
    Route::put('/admin-api/communication/settings/{channel}', [\App\Http\Controllers\AdminCommunicationController::class, 'settings']);
    Route::post('/admin-api/communication/smtp/test', [\App\Http\Controllers\AdminCommunicationController::class, 'testSmtp'])->middleware('throttle:5,1');
    Route::post('/admin-api/communication/gupshup/test', [\App\Http\Controllers\AdminCommunicationController::class, 'testGupshup'])->middleware('throttle:1,1');
    Route::post('/admin-api/communication/email-templates', [\App\Http\Controllers\AdminCommunicationController::class, 'saveTemplate']);
    Route::put('/admin-api/communication/email-templates/{id}', [\App\Http\Controllers\AdminCommunicationController::class, 'saveTemplate'])->whereNumber('id');
    Route::delete('/admin-api/communication/email-templates/{id}', [\App\Http\Controllers\AdminCommunicationController::class, 'deleteTemplate'])->whereNumber('id');
    Route::get('/admin-api/communication/recipients', [\App\Http\Controllers\AdminCommunicationController::class, 'recipients']);
    Route::get('/admin-api/communication/emails', [\App\Http\Controllers\AdminCommunicationController::class, 'history']);
    Route::post('/admin-api/communication/emails', [\App\Http\Controllers\AdminCommunicationController::class, 'createCampaign'])->middleware('throttle:10,1');
    Route::post('/admin-api/communication/emails/{id}/process', [\App\Http\Controllers\AdminCommunicationController::class, 'processCampaign'])->whereNumber('id')->middleware('throttle:120,1');
    Route::get('/admin-api/communication/whatsapp-templates', [\App\Http\Controllers\AdminCommunicationController::class, 'whatsappTemplates']);
    Route::post('/admin-api/communication/whatsapp-templates', [\App\Http\Controllers\AdminCommunicationController::class, 'submitWhatsappTemplate'])->middleware('throttle:10,1');
    Route::delete('/admin-api/communication/whatsapp-templates', [\App\Http\Controllers\AdminCommunicationController::class, 'deleteWhatsappTemplate'])->middleware('throttle:10,1');
    Route::get('/admin-api/candidate-notifications', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'index']);
    Route::get('/admin-api/candidate-notifications/jobs', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'jobs']);
    Route::get('/admin-api/candidate-notifications/context', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'context'])->middleware('throttle:30,1');
    Route::post('/admin-api/candidate-notifications/preview', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'preview'])->middleware('throttle:20,1');
    Route::post('/admin-api/candidate-notifications/sample', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'sample'])->middleware('throttle:30,1');
    Route::post('/admin-api/candidate-notifications/{id}/send', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'send'])->whereUuid('id')->middleware('throttle:10,1');
    Route::post('/admin-api/candidate-notifications/{id}/process', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'process'])->whereUuid('id')->middleware('throttle:120,1');
    Route::get('/admin-api/candidate-notifications/{id}', [\App\Http\Controllers\AdminCandidateMessagingController::class, 'status'])->whereUuid('id');
    Route::get('/admin-api/candidates', [\App\Http\Controllers\AdminCandidateController::class, 'index']);
    Route::get('/admin-api/candidates/export', [\App\Http\Controllers\AdminCandidateController::class, 'export']);
    Route::get('/admin-api/candidates/sample', [\App\Http\Controllers\AdminCandidateImportController::class, 'sample']);
    Route::post('/admin-api/candidates/import/upload', [\App\Http\Controllers\AdminCandidateImportController::class, 'upload'])->middleware('throttle:10,1');
    Route::post('/admin-api/candidates/import/preview', [\App\Http\Controllers\AdminCandidateImportController::class, 'preview']);
    Route::post('/admin-api/candidates/import/confirm', [\App\Http\Controllers\AdminCandidateImportController::class, 'confirm']);
    Route::post('/admin-api/candidates/actions', [\App\Http\Controllers\AdminCandidateController::class, 'actions']);
    Route::patch('/admin-api/candidates/{code}', [\App\Http\Controllers\AdminCandidateController::class, 'update']);
    Route::get('/admin-api/candidates/{code}', [\App\Http\Controllers\AdminCandidateController::class, 'show']);
    Route::get('/admin-api/candidates/{code}/photo', [\App\Http\Controllers\AdminCandidateController::class, 'photo']);
    foreach (['admin-api', 'employer-api'] as $prefix) {
        Route::get("/$prefix/candidates/{code}/whatsapp", [\App\Http\Controllers\WhatsAppController::class, 'context'])->middleware('throttle:30,1');
        Route::post("/$prefix/candidates/{code}/whatsapp", [\App\Http\Controllers\WhatsAppController::class, 'send'])->middleware('throttle:10,1');
    }
    Route::get('/admin-api/reports', [\App\Http\Controllers\AdminReportController::class, 'index']);
    Route::get('/admin-api/dashboard', [\App\Http\Controllers\AdminDashboardController::class, 'show']);
    Route::get('/admin-api/review-notifications', [\App\Http\Controllers\AdminReviewQueueController::class, 'index']);
    Route::post('/admin-api/review-notifications/read', [\App\Http\Controllers\AdminReviewQueueController::class, 'read']);
    Route::post('/employer-api/interviews/select', [\App\Http\Controllers\EmployerInterviewPipelineController::class, 'select'])->middleware('throttle:10,1');
    Route::get('/employer-api/identity', [\App\Http\Controllers\EmployerWorkspaceController::class, 'identity']);
    Route::get('/employer-api/workspace', [\App\Http\Controllers\EmployerWorkspaceController::class, 'workspace']);
    Route::post('/employer-api/profile', [\App\Http\Controllers\EmployerWorkspaceController::class, 'updateProfile']);
    Route::get('/employer-api/profile/photo', [\App\Http\Controllers\EmployerWorkspaceController::class, 'photo']);
    Route::post('/employer-api/profile/photo', [\App\Http\Controllers\EmployerWorkspaceController::class, 'updatePhoto'])->middleware('throttle:15,1');
    Route::get('/employer-api/document', [\App\Http\Controllers\EmployerWorkspaceController::class, 'document']);
    Route::post('/employer-api/jobs', [\App\Http\Controllers\EmployerWorkspaceController::class, 'saveJob']);
    Route::put('/employer-api/jobs/{id}', [\App\Http\Controllers\EmployerWorkspaceController::class, 'saveJob']);
    Route::get('/employer-api/jobs/{id}/stats', [\App\Http\Controllers\JobEngagementController::class, 'stats'])->whereNumber('id');
    Route::post('/employer-api/jobs/{id}/share', [\App\Http\Controllers\JobEngagementController::class, 'share'])->whereNumber('id')->middleware('throttle:5,10,employer-job-share:');
    Route::get('/employer-api/jobs/{id}/candidates', [\App\Http\Controllers\JobCandidateController::class, 'index'])->whereNumber('id');
    Route::post('/employer-api/jobs/{id}/candidates/unlock', [\App\Http\Controllers\JobCandidateController::class, 'unlock'])->whereNumber('id');
    Route::post('/employer-api/jobs/{id}/candidates/export', [\App\Http\Controllers\JobCandidateController::class, 'export'])->whereNumber('id');
    Route::post('/employer-api/jobs/{id}/candidates/{candidate}/skip', [\App\Http\Controllers\JobCandidateController::class, 'reject'])->whereNumber(['id', 'candidate']);
    Route::post('/employer-api/jobs/{id}/candidates/{candidate}/restore', [\App\Http\Controllers\JobCandidateController::class, 'restore'])->whereNumber(['id', 'candidate']);
    Route::post('/employer-api/jobs/{id}/candidates/{candidate}/shortlist', [\App\Http\Controllers\JobCandidateController::class, 'shortlist'])->whereNumber(['id', 'candidate']);
    Route::get('/employer-api/jobs/{id}/candidates/{candidate}/resume', [\App\Http\Controllers\JobCandidateController::class, 'resume'])->whereNumber(['id', 'candidate']);
    Route::post('/employer-api/jobs/{id}/candidates/{candidate}/invite', [\App\Http\Controllers\JobCandidateController::class, 'invite'])->whereNumber(['id', 'candidate'])->middleware('throttle:10,1');
    Route::get('/employer-api/jobs/{id}/shortlist-events/context', [\App\Http\Controllers\EmployerShortlistEventController::class, 'context'])->whereNumber('id');
    Route::get('/employer-api/jobs/{id}/shortlist-events', [\App\Http\Controllers\EmployerShortlistEventController::class, 'index'])->whereNumber('id');
    Route::get('/employer-api/jobs/{id}/shortlist-events/{event}', [\App\Http\Controllers\EmployerShortlistEventController::class, 'show'])->whereNumber(['id', 'event']);
    Route::post('/employer-api/jobs/{id}/shortlist-events', [\App\Http\Controllers\EmployerShortlistEventController::class, 'store'])->whereNumber('id')->middleware('throttle:5,1');
    Route::get('/admin-api/employers', [\App\Http\Controllers\EmployerWorkspaceController::class, 'adminIndex']);
    Route::get('/admin-api/employers/stats', [\App\Http\Controllers\AdminEmployerAnalyticsController::class, 'stats']);
    Route::get('/admin-api/employers/export', [\App\Http\Controllers\AdminEmployerAnalyticsController::class, 'export']);
    Route::get('/admin-api/employers/{id}', [\App\Http\Controllers\AdminEmployerAnalyticsController::class, 'show'])->whereNumber('id');
    Route::post('/admin-api/employers/actions', [\App\Http\Controllers\AdminEmployerAnalyticsController::class, 'bulk']);
    Route::patch('/admin-api/employers/{id}', [\App\Http\Controllers\AdminEmployerAnalyticsController::class, 'update']);
    Route::get('/admin-api/employers/{id}/document', [\App\Http\Controllers\EmployerWorkspaceController::class, 'adminDocument']);
    Route::patch('/admin-api/employers/{id}/review', [\App\Http\Controllers\EmployerWorkspaceController::class, 'review']);

    Route::post('/center-api/jobs/{id}/share', [\App\Http\Controllers\CenterWorkspaceController::class, 'share'])->whereNumber('id')->middleware('throttle:30,1');
    Route::get('/center-api/workspace', [\App\Http\Controllers\CenterWorkspaceController::class, 'show']);
    Route::patch('/center-api/placements/{id}/joining', [\App\Http\Controllers\CenterWorkspaceController::class, 'joining']);
    Route::get('/center-api/identity', [CenterDashboardController::class, 'identity']);
    Route::get('/center-api/dashboard', [CenterDashboardController::class, 'show']);
    Route::get('/center-api/onboarding', [TrainingCenterRegistrationController::class, 'show']);
    Route::put('/center-api/onboarding', [TrainingCenterRegistrationController::class, 'update']);
    Route::get('/admin-api/batch-stats', [\App\Http\Controllers\CenterBatchStatsController::class, 'adminIndex']);
    Route::get('/center-api/batch-stats', [\App\Http\Controllers\CenterBatchStatsController::class, 'index']);
    Route::get('/center-api/batches', [\App\Http\Controllers\CenterBatchController::class, 'batches']);
    Route::post('/center-api/batches/reserve-code', [\App\Http\Controllers\CenterBatchController::class, 'reserveCode'])->middleware('throttle:30,1');
    Route::post('/center-api/batches', [\App\Http\Controllers\CenterBatchController::class, 'saveBatch']);
    Route::put('/center-api/batches/{id}', [\App\Http\Controllers\CenterBatchController::class, 'saveBatch']);
    Route::post('/center-api/batches/{id}/assign', [\App\Http\Controllers\CenterBatchController::class, 'assign']);
    Route::get('/center-api/candidate-context', [CenterCandidateController::class, 'context']);
    Route::post('/center-api/candidates', [CenterCandidateController::class, 'store']);
    Route::get('/center-api/candidates', [CenterCandidateController::class, 'index']);
    Route::get('/center-api/candidates/csv', [CenterCandidateController::class, 'csv']);
    Route::post('/center-api/candidates/import/preview', [CenterCandidateController::class, 'previewImport']);
    Route::post('/center-api/candidates/import/confirm', [CenterCandidateController::class, 'confirmImport']);
    Route::get('/center-api/candidates/invite', [CenterCandidateController::class, 'invite']);
    Route::post('/center-api/candidates/invite', [CenterCandidateController::class, 'sendInvite'])->middleware('throttle:10,1');
    Route::match(['get', 'patch'], '/center-api/candidates/{code}/edit', [CenterCandidateController::class, 'edit']);
    Route::get('/admin-api/master-data', [AdminMasterDataController::class, 'index']);
    Route::get('/admin-api/industry-skills', [\App\Http\Controllers\IndustrySkillsController::class, 'index']);
    Route::put('/admin-api/industry-skills/{industry}', [\App\Http\Controllers\IndustrySkillsController::class, 'update']);
    Route::post('/admin-api/master-data/{type}', [AdminMasterDataController::class, 'store']);
    Route::patch('/admin-api/master-data/{type}/{id}', [AdminMasterDataController::class, 'update']);
    Route::get('/admin-api/batches', [AdminTrainingCenterController::class, 'batches']);
    Route::get('/admin-api/training-centers', [AdminTrainingCenterController::class, 'index']);
    Route::post('/admin-api/training-partners', [AdminTrainingCenterController::class, 'storePartner']);
    Route::post('/admin-api/training-centers', [AdminTrainingCenterController::class, 'store']);
    Route::put('/admin-api/training-centers/{id}', [AdminTrainingCenterController::class, 'update']);
    Route::patch('/admin-api/training-centers/{id}/review', [AdminTrainingCenterController::class, 'review']);
});
Route::middleware('auth:candidate')->group(function () {
    Route::get('/candidate-api/dashboard', [\App\Http\Controllers\CandidateDashboardController::class, 'show']);
    Route::post('/candidate-api/jobs/{id}/apply', [\App\Http\Controllers\JobEngagementController::class, 'apply'])->whereNumber('id')->middleware('throttle:30,1');
    Route::post('/candidate-api/jobs/{id}/share', [\App\Http\Controllers\JobEngagementController::class, 'share'])->whereNumber('id')->middleware('throttle:5,10,candidate-job-share:');
    Route::get('/candidate-api/opportunities', [\App\Http\Controllers\JobEngagementController::class, 'opportunities']);
    Route::post('/candidate-api/jobs/{id}/events', [\App\Http\Controllers\JobEngagementController::class, 'record'])->whereNumber('id')->middleware('throttle:120,1');
    Route::get('/candidate-api/profile', [CandidateSessionController::class, 'show']);
    Route::post('/candidate-api/resume/preview', [\App\Http\Controllers\CandidateResumeController::class, 'preview']);
    Route::put('/candidate-api/resume', [\App\Http\Controllers\CandidateResumeController::class, 'save']);
    Route::post('/candidate-api/resume/download', [\App\Http\Controllers\CandidateResumeController::class, 'download']);
    Route::post('/candidate-api/profile/photo', [CandidateProfileController::class, 'updatePhoto'])->middleware('throttle:15,1,candidate-profile-photo:');
    Route::get('/candidate-api/profile/photo', [CandidateProfileController::class, 'photo']);
    Route::get('/candidate-api/profile/details', [CandidateProfileController::class, 'show']);
    Route::patch('/candidate-api/profile', [CandidateProfileController::class, 'update']);
});

/*
|--------------------------------------------------------------------------
| React application
|--------------------------------------------------------------------------
|
| React Router owns all browser-facing routes. Laravel API and webhook
| endpoints are registered separately and are deliberately excluded here.
|
*/
Route::middleware('auth:candidate')->group(function () {
    Route::get('/candidate-api/employment', [\App\Http\Controllers\EmploymentWorkflowController::class, 'candidate']);
    Route::post('/candidate-api/employment/respond', [\App\Http\Controllers\EmploymentWorkflowController::class, 'respond'])->middleware('throttle:30,1');
});

Route::post('/public-api/enquiries', [\App\Http\Controllers\WebsiteEnquiryController::class, 'store'])->middleware('throttle:5,1');
Route::get('/admin-api/enquiries', [\App\Http\Controllers\WebsiteEnquiryController::class, 'index'])->middleware('auth:web');

Route::get('/public-api/company-logos', [\App\Http\Controllers\HomepageDiscoveryController::class, 'logos']);
Route::get('/public-api/company-logos/{id}/image', [\App\Http\Controllers\HomepageDiscoveryController::class, 'image'])->whereNumber('id');
Route::get('/public-api/jobs', [\App\Http\Controllers\HomepageDiscoveryController::class, 'jobs'])->middleware('throttle:120,1');
Route::get('/public-api/jobs/{id}', [\App\Http\Controllers\JobEngagementController::class, 'publicJob'])->whereNumber('id')->middleware('throttle:120,1');
Route::view('/jobs/{id}', 'app')->whereNumber('id')->name('jobs.public');
Route::get('/public-api/hero-slides', [\App\Http\Controllers\HeroSlideController::class, 'index']);
Route::get('/public-api/hero-slides/{id}/image', [\App\Http\Controllers\HeroSlideController::class, 'image'])->whereNumber('id')->name('hero-slide.image');

Route::get('/{name}', [WebsiteSeoController::class, 'crawler'])->where('name', 'robots\.txt|llms\.txt');
Route::get('/website-custom.css', [WebsiteSeoController::class, 'css'])->name('website-seo.css');
Route::get('/website-favicon.png', [WebsiteSeoController::class, 'favicon'])->name('website-seo.favicon');

Route::get('/admin/{path?}', function (\Illuminate\Http\Request $request) {
    if (!\Illuminate\Support\Facades\Auth::guard('web')->check()) {
        $query = $request->getQueryString();
        $request->session()->put('admin.destination', '/'.$request->path().($query ? '?'.$query : ''));

        return redirect('/admin225');
    }

    return view('app');
})->where('path', '.*');

Route::view('/{path?}', 'app')
    ->where('path', '^(?!api(?:/|$)|webhooks(?:/|$)).*');
