<?php

namespace App\Http\Middleware;

use App\Services\{AccountImpersonation, DemoAccounts};
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TrackDemoSession
{
    public function __construct(private DemoAccounts $demos) {}

    public function handle(Request $request, Closure $next)
    {
        if ($request->session()->has(AccountImpersonation::KEY)) return $next($request);

        // An expired Laravel session has no logout event. Also sweep on entry
        // so a demo can be repeated even when the scheduler isn't running.
        if ($request->is('auth/otp/*', 'auth/login', 'auth/account-code/*', 'auth/register/*', 'api/candidates')
            && $request->isMethod('post') && ! $request->is('auth/otp/status')) {
            $this->demos->expireIdle();
        }

        foreach (['candidate', 'web'] as $guard) {
            $account = Auth::guard($guard)->user();
            if (! $account) continue;
            // A different browser may still hold a session for a retired demo.
            if (($guard === 'candidate' ? $account->profile_status : $account->status) === DemoAccounts::RETIRED) {
                Auth::guard($guard)->logout();
                continue;
            }
            if (! $this->demos->isDemo($account)) continue;
            // Only synthetic accounts use updated_at as their session heartbeat.
            $active = $account->newQuery()->whereKey($account->id)->where('test_phone', $account->test_phone)
                ->where('updated_at', '>', now()->subMinutes(config('session.lifetime')));
            if (! $active->update(['updated_at' => now()]) && ! $active->exists()) {
                $this->demos->retire($account, now()->subMinutes(config('session.lifetime')));
                Auth::guard($guard)->logout();
                continue;
            }
        }

        return $next($request);
    }
}
