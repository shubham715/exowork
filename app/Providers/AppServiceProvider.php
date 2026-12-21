<?php

namespace App\Providers;

use App\Services\AuthVerification;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use App\Notifications\ManagedResetPassword;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Keep the original text part for campaigns, account codes and SMTP checks.
        Event::listen(MessageSending::class, static function (MessageSending $event): void {
            $email = $event->message;
            if ($email->getHtmlBody() === null && is_string($email->getTextBody())) {
                $email->html(view('emails.managed', [
                    'message' => $event->data['message'],
                    'heading' => $email->getSubject(),
                    'messageBody' => $email->getTextBody(),
                ])->render());
            }
        });

        RateLimiter::for('public-registration', function (Request $request) {
            $role = match ($request->path()) {
                'auth/register/employer' => 'employer',
                'auth/register/training-center' => 'center',
                default => 'candidate',
            };
            $token = $request->input('verification_token');
            if (is_string($token) && strlen($token) === 64) {
                $proof = app(AuthVerification::class)->registrationProof($request, $role, $token);
                if (isset($proof['test_account_phone']) && $proof['phone'] === $request->input($role === 'candidate' ? 'whatsapp' : 'phone')) {
                    return Limit::none();
                }
            }

            $candidate = $role === 'candidate';
            return Limit::perMinute($candidate ? 10 : 5)->by(($candidate ? 'candidate:' : 'user:').($request->user()?->getAuthIdentifier() ?? $request->ip()));
        });

        RateLimiter::for('phone-code-send', function (Request $request) {
            $profile = $request->is('auth/profile-password/code');
            $whatsapp = $request->is('auth/otp/send') || $request->input('channel') === 'whatsapp';
            $phone = $profile ? $request->user()?->test_phone : $request->input('phone');
            if ($whatsapp && is_string($phone) && app(AuthVerification::class)->testMode($phone) !== null) {
                return Limit::none();
            }

            return Limit::perMinute(5)->by($request->path().'|'.($request->user()?->getAuthIdentifier() ?? $request->ip()));
        });

        ResetPassword::toMailUsing(function ($notifiable, $token) {
            return (new ManagedResetPassword($token))->toMail($notifiable);
        });
    }
}
