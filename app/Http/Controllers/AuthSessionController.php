<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use App\Models\User;
use App\Services\PublicAccount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthSessionController extends Controller
{
    public function store(Request $request, bool $verifiedOtp = false): JsonResponse
    {
        $data = $request->validate([
            'role' => ['required', 'in:candidate,center,employer,admin,backend'],
            'identifier' => ['required', 'string', 'max:255'],
            'password' => [$verifiedOtp ? 'nullable' : 'required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ]);
        $identifier = trim($data['identifier']);
        $role = $data['role'];
        $accounts = app(PublicAccount::class);
        $byEmail = str_contains($identifier, '@');
        $phone=preg_replace('/\D+/', '', $identifier);
        if(strlen($phone)===12 && str_starts_with($phone,'91')) $phone=substr($phone,2);
        if (! $byEmail && ! $verifiedOtp && in_array($role, ['candidate', 'employer', 'center'], true)
            && app(\App\Services\AuthVerification::class)->testMode($phone) !== null) {
            $phone = app(\App\Services\PhoneLoginAccount::class)->latestTestAccountPhone($phone, $role);
            if (! $phone) return response()->json(['message' => 'Invalid credentials.'], 422);
        }
        if ($verifiedOtp && ($error = app(\App\Services\PhoneLoginAccount::class)->error($identifier, $data['role']))) {
            return response()->json($error, 422);
        }
        if ($role === 'candidate') {
            $candidate = $byEmail ? $accounts->byEmail(Candidate::query(), strtolower($identifier)) : Candidate::where('whatsapp', $phone)->first();
            if (! $candidate || (!$verifiedOtp && (!$candidate->password || ! Hash::check($data['password'], $candidate->password))) || $candidate->profile_status !== 'active') {
                return response()->json(['message' => 'Invalid credentials.'], 422);
            }
            return $this->signIn($request, $candidate, $role, $data['remember'] ?? false);
        }

        $user = $byEmail ? $accounts->byEmail(User::query(), strtolower($identifier)) : User::where('phone', $phone)->first();
        $roleKeys = match ($role) {
            'admin' => PublicAccount::STAFF_ROLES,
            'backend' => [],
            default => [PublicAccount::USER_ROLES[$role]],
        };
        $hasRole = $user && ($role === 'backend' ? $accounts->isBackendMember($user) : $accounts->roles($user)->whereIn('roles.key', $roleKeys)->exists());
        if (! $user || $user->status !== 'active' || ! $hasRole || (!$verifiedOtp && ! Hash::check($data['password'], $user->password))) {
            return response()->json(['message' => 'Invalid credentials.'], 422);
        }
        if ($role === 'employer' && ! $accounts->hasEmployerWorkspace($user)) {
            return response()->json(['message' => 'No active employer workspace is linked to this account.'], 422);
        }

        return $this->signIn($request, $user, $role, $data['remember'] ?? false);
    }

    public function signIn(Request $request, Candidate|User $account, string $role, bool $remember = false): JsonResponse
    {
        if (app(\App\Services\DemoAccounts::class)->isDemo($account)) $remember = false;
        if ($account instanceof Candidate) {
            Auth::guard('web')->logout();
            Auth::guard('candidate')->login($account, $remember);
            $destination = '/candidate/opportunities';
        } else {
            Auth::guard('candidate')->logout();
            Auth::guard('web')->login($account, $remember);
            $account->forceFill(['last_login_at' => now()])->save();
            $destination = match ($role) {
                'center' => DB::table('organization_memberships')->join('training_centers', 'training_centers.id', '=', 'organization_memberships.training_center_id')->where('organization_memberships.user_id', $account->id)->where('organization_memberships.status', 'active')->where('training_centers.onboarding_step', '<', 3)->exists() ? '/center/onboarding' : '/center/dashboard',
                'employer' => '/employer/dashboard',
                'backend' => '/backend/workspace',
                default => '/admin/dashboard',
            };
        }
        if ($role === 'admin') {
            $request->session()->put('admin.authenticated_at', now()->timestamp);
            $destination = $request->session()->pull('admin.destination', $destination);
        }
        $request->session()->regenerate();

        return response()->json(['destination' => $destination, 'csrf_token' => csrf_token()]);
    }

    public function destroy(Request $request): JsonResponse
    {
        foreach ((array) $request->session()->get('registration_verifications', []) as $token) {
            if (is_string($token)) \Illuminate\Support\Facades\Cache::forget('registration-proof:'.hash('sha256', $token));
        }
        foreach (['web', 'candidate'] as $guard) {
            $account = Auth::guard($guard)->user();
            if ($account) app(\App\Services\DemoAccounts::class)->retire($account);
            Auth::guard($guard)->logout();
        }
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Signed out.', 'csrf_token' => csrf_token()]);
    }
}
