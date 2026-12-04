<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class GuardBackendMember
{
    public function handle(Request $request, Closure $next)
    {
        $user = Auth::guard('web')->user();
        if ($user && DB::table('backend_members')->where('user_id', $user->id)->exists()) {
            abort_unless($user->status === 'active' || $request->is('auth/logout'), 403, 'This account is disabled.');
            abort_unless($request->is('backend', 'backend/*', 'backend-api/*', 'auth/logout', 'auth/csrf-token'), 403, 'Use your backend workspace.');
        }
        return $next($request);
    }
}
