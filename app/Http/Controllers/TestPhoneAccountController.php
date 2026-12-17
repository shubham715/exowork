<?php

namespace App\Http\Controllers;

use App\Services\{AuthVerification, PublicAccount};
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TestPhoneAccountController extends Controller
{
    private function canMove(Request $request): bool
    {
        return $request->user() && app(PublicAccount::class)->roles($request->user())->where('roles.key', 'superadmin')->exists();
    }

    public function check(Request $request): JsonResponse
    {
        abort_unless($request->user()?->hasPermission('masters.manage'), 403);
        $phone = $request->validate(['phone' => ['required', 'string', 'regex:/^[6-9][0-9]{9}$/']])['phone'];

        return response()->json([
            'phone' => $phone, 'used' => app(AuthVerification::class)->phoneIsRegistered($phone),
            'accounts' => $this->conflicts($request, $phone),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function conflicts(Request $request, string $phone): array
    {
        if (! $this->canMove($request)) return [];

        $accounts = DB::table('candidates')->where('whatsapp', $phone)->whereNull('deleted_at')
            ->get(['id', 'candidate_code', 'first_name', 'last_name'])->map(fn ($candidate) => [
                'id' => $candidate->id, 'type' => 'candidate',
                'name' => trim($candidate->first_name.' '.$candidate->last_name).' ('.$candidate->candidate_code.')',
            ])->all();
        $user = DB::table('users')->where('phone', $phone)->first(['id', 'name', 'email']);
        if ($user && $this->isPublicUser($user->id)) {
            $accounts[] = ['id' => $user->id, 'type' => 'user', 'name' => $user->name.' ('.$user->email.')'];
        }

        return $accounts;
    }

    public function update(Request $request): JsonResponse
    {
        abort_unless($this->canMove($request), 403);
        $data = $request->validate([
            'type' => ['required', 'in:candidate,user'], 'id' => ['required', 'integer', 'min:1'],
            'phone' => ['required', 'string', 'regex:/^[6-9][0-9]{9}$/'],
            'replacement_phone' => ['required', 'string', 'regex:/^[6-9][0-9]{9}$/', 'different:phone'],
            'current_password' => ['required', 'current_password:web'],
        ]);
        $verification = app(AuthVerification::class);

        DB::transaction(function () use ($request, $data, $verification) {
            $candidate = $data['type'] === 'candidate';
            $column = $candidate ? 'whatsapp' : 'phone';
            $query = DB::table($candidate ? 'candidates' : 'users')->where('id', $data['id'])->where($column, $data['phone']);
            if ($candidate) $query->whereNull('deleted_at');

            $account = $query->lockForUpdate()->first();
            if (! $account || (! $candidate && ! $this->isPublicUser($account->id))) {
                throw ValidationException::withMessages(['phone' => __('test_phone.account_changed')]);
            }
            $replacement = $data['replacement_phone'];
            if ($verification->phoneIsRegistered($replacement) || in_array($replacement, $verification->settings()['test_phone_numbers'], true)) {
                throw ValidationException::withMessages(['replacement_phone' => __('test_phone.replacement_in_use')]);
            }

            $query->update([$column => $replacement, 'updated_at' => now()]);
            DB::table('audit_logs')->insert([
                'actor_user_id' => $request->user()->id, 'action' => 'admin.account_phone_changed',
                'subject_type' => $data['type'], 'subject_id' => $account->id,
                'changes' => json_encode(['fields' => [$column]], JSON_THROW_ON_ERROR),
                'ip_address' => $request->ip(), 'created_at' => now(),
            ]);
        });

        return response()->json(['message' => __('test_phone.account_updated')]);
    }

    private function isPublicUser(int $id): bool
    {
        $roles = DB::table('user_roles')->join('roles', 'roles.id', '=', 'user_roles.role_id')
            ->where('user_roles.user_id', $id)->pluck('roles.key');

        return $roles->intersect(PublicAccount::USER_ROLES)->isNotEmpty()
            && $roles->intersect(PublicAccount::STAFF_ROLES)->isEmpty()
            && ! DB::table('backend_members')->where('user_id', $id)->exists();
    }
}
