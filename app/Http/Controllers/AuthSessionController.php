<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use App\Models\User;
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
        $phone=preg_replace('/\D+/', '', $identifier);
        if(strlen($phone)===12 && str_starts_with($phone,'91')) $phone=substr($phone,2);
        if ($verifiedOtp && ($error = app(\App\Services\PhoneLoginAccount::class)->error($identifier, $data['role']))) {
            return response()->json($error, 422);
        }
        if ($data['role'] === 'candidate') {
            $candidate = Candidate::query()->where(str_contains($identifier,'@')?'email':'whatsapp',str_contains($identifier,'@')?strtolower($identifier):$phone)->first();
            if (! $candidate || (!$verifiedOtp && (!$candidate->password || ! Hash::check($data['password'], $candidate->password))) || $candidate->profile_status !== 'active') {
                return response()->json(['message' => 'Invalid credentials.'], 422);
            }
            Auth::guard('web')->logout();
            Auth::guard('candidate')->login($candidate, $data['remember'] ?? false);
            $destination = '/candidate/opportunities';
        } else {
            $user = User::query()->where(str_contains($identifier,'@')?'email':'phone',str_contains($identifier,'@')?strtolower($identifier):$phone)->first();
            $roleKeys = $data['role'] === 'center' ? ['training_partner'] : ($data['role'] === 'admin' ? ['admin', 'superadmin', 'agent'] : ['employer']);
            $hasRole = $user && DB::table('user_roles')->join('roles', 'roles.id', '=', 'user_roles.role_id')
                ->where('user_roles.user_id', $user->id)->whereIn('roles.key', $roleKeys)->exists();
            if ($data['role'] === 'backend') {
                $hasRole = $user && DB::table('backend_members')->where('user_id', $user->id)->exists();
            }
            if (! $user || $user->status !== 'active' || ! $hasRole || (!$verifiedOtp && ! Hash::check($data['password'], $user->password))) {
                return response()->json(['message' => 'Invalid credentials.'], 422);
            }
            if ($data['role'] === 'employer' && ! DB::table('organization_memberships as m')->join('employers as e', 'e.id', '=', 'm.employer_id')->where('m.user_id', $user->id)->where('m.status', 'active')->whereNull('e.deleted_at')->where('e.status', '!=', 'inactive')->exists()) {
                return response()->json(['message' => 'No active employer workspace is linked to this account.'], 422);
            }
            Auth::guard('candidate')->logout();
            Auth::guard('web')->login($user, $data['remember'] ?? false);
            $user->forceFill(['last_login_at' => now()])->save();
            $destination = $data['role'] === 'center' ? (DB::table('organization_memberships')->join('training_centers', 'training_centers.id', '=', 'organization_memberships.training_center_id')->where('organization_memberships.user_id', $user->id)->where('organization_memberships.status', 'active')->where('training_centers.onboarding_step', '<', 3)->exists() ? '/center/onboarding' : '/center/dashboard') : ($data['role'] === 'employer' ? '/employer/dashboard' : '/admin/dashboard');
        }
        if ($data['role'] === 'backend') $destination = '/backend/workspace';
        if ($data['role'] === 'admin') {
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
        Auth::guard('web')->logout();
        Auth::guard('candidate')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Signed out.', 'csrf_token' => csrf_token()]);
    }
}
