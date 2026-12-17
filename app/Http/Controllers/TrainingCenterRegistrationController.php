<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class TrainingCenterRegistrationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $verification = app(\App\Services\AuthVerification::class);
        $testAccountPhone = $verification->requireRegistration($request, 'center', (string) $request->input('phone'));
        $data = $request->validate([
            'organization_name' => ['nullable', 'string', 'max:255'],
            'center_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'regex:/^\d{10}$/', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'state' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
        ]);

        $data['organization_name'] = $data['organization_name'] ?? $data['center_name'];
        $userId = DB::transaction(function () use ($data, $testAccountPhone) {
            $accountPhone = $testAccountPhone ?? $data['phone'];
            $userId = DB::table('users')->insertGetId([
                'name' => $data['organization_name'], 'email' => strtolower($data['email']), 'phone' => $accountPhone,
                'test_phone' => $testAccountPhone === null ? null : $data['phone'],
                'password' => Hash::make($data['password']), 'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
            ]);
            $centerId = DB::table('training_centers')->insertGetId([
                'training_partner_id' => null,
                'code' => 'EXO-CTR-'.str_pad((string) (DB::table('training_centers')->max('id') + 1), 4, '0', STR_PAD_LEFT),
                'name' => $data['center_name'], 'spoc_phone' => $data['phone'], 'spoc_email' => strtolower($data['email']), 'state' => $data['state'], 'district' => $data['district'], 'status' => 'pending',
                'onboarding_step' => 0, 'created_at' => now(), 'updated_at' => now(),
            ]);
            $roleId = DB::table('roles')->where('key', 'training_partner')->value('id');
            DB::table('user_roles')->insert(['user_id' => $userId, 'role_id' => $roleId]);
            DB::table('organization_memberships')->insert(['user_id' => $userId, 'training_partner_id' => null, 'training_center_id' => $centerId, 'membership_role' => 'owner', 'status' => 'active', 'created_at' => now(), 'updated_at' => now()]);
            app(\App\Services\AdminEmail::class)->send('New training center registered', $data['center_name'], '/admin/centers?review='.$centerId, ['New user account' => $data['email']], review: true);
            return $userId;
        });
        Auth::guard('candidate')->logout();
        Auth::guard('web')->loginUsingId($userId);
        $verification->consume($request);
        $request->session()->regenerate();
        return response()->json(['destination' => '/center/onboarding', 'csrf_token' => csrf_token()], 201);
    }

    public function show(Request $request): JsonResponse
    {
        $center = $this->center($request);
        $partner = DB::table('training_partners')->find($center->training_partner_id);
        return response()->json(['step' => $center->onboarding_step, 'partner' => $partner, 'center' => $center]);
    }

    public function update(Request $request): JsonResponse
    {
        $center = $this->center($request);
        $control = $request->validate([
            'step' => ['required', 'integer', 'between:0,3'],
            'completed_step' => ['required', 'integer', 'between:0,2'],
            'draft' => ['sometimes', 'boolean'],
        ]);
        $completedStep = (int) $control['completed_step'];
        $draft = (bool) ($control['draft'] ?? false);
        abort_unless((int) $control['step'] === $completedStep + ($draft ? 0 : 1), 422, 'Invalid onboarding step.');
        // Onboarding describes the center itself; courses belong to batches and students.
        $required = Rule::requiredIf(! $draft);
        $data = $request->validate([
            'step' => ['required', 'integer', 'between:0,3'],
            'center_type' => [$required, 'nullable', Rule::in(['Individual', 'Private', 'Government', 'NGO', 'ITI', 'Polytechnic', 'College', 'Skill Training Center'])],
            'spoc_name' => [$required, 'nullable', 'string', 'max:255'],
            'whatsapp_consent' => 'sometimes|boolean',
            'spoc_phone' => [$required, 'nullable', 'regex:/^\d{10}$/'],
            'spoc_email' => [$required, 'nullable', 'email', 'max:255'],
            'website' => ['nullable', 'url', 'max:255'],
            'state' => [$required, 'nullable', 'string', 'max:80'],
            'district' => [$required, 'nullable', 'string', 'max:80'],
            'city_block' => [$required, 'nullable', 'string', 'max:100'],
            'address' => [$required, 'nullable', 'string', 'max:1000'],
            'pincode' => [$required, 'nullable', 'digits:6'],
        ], [], [
            'spoc_name' => 'contact person', 'spoc_phone' => 'contact mobile',
            'spoc_email' => 'contact email', 'city_block' => 'city or town', 'pincode' => 'PIN code',
        ]);
        $step = (int) $data['step']; unset($data['step']);
        if (array_key_exists('whatsapp_consent', $data)) {
            DB::table('whatsapp_center_preferences')->updateOrInsert(['training_center_id' => $center->id], ['consent' => $data['whatsapp_consent'], 'created_at' => now(), 'updated_at' => now()]);
            if ($data['whatsapp_consent'] && ! $center->whatsapp_consent) {
                $number = $data['spoc_phone'] ?? $center->spoc_phone;
                if ($number) DB::table('whatsapp_opt_outs')->where('recipient', app(\App\Services\WhatsAppCloud::class)->recipient($number))->delete();
            }
            unset($data['whatsapp_consent']);
        }
        DB::transaction(function () use ($center, $data, $step) {
            $partnerLocation = ['state' => $data['state'] ?? $center->state, 'district' => $data['district'] ?? $center->district];
            $data['onboarding_step'] = max($center->onboarding_step, $step);
            if ($data['onboarding_step'] >= 3) $data['onboarding_step'] = 3;
            $changed = collect($data)->except('onboarding_step')->contains(fn ($value, $key) => (string) $value !== (string) ($center->$key ?? ''));
            if ($changed && in_array($center->status, ['verified', 'rejected', 'active'])) {
                $data = [...$data, 'status' => 'pending', 'verified_at' => null, 'verified_by_user_id' => null, 'review_remarks' => null];
            }
            DB::table('training_centers')->where('id', $center->id)->update([...$data, ...$partnerLocation, 'updated_at' => now()]);
            if (($data['status'] ?? null) === 'pending' || ($center->onboarding_step < 3 && $data['onboarding_step'] === 3)) {
                app(\App\Services\AdminEmail::class)->send('Training center profile ready for review', $center->name, '/admin/centers?review='.$center->id, review: true);
            }
        });
        return response()->json(['step' => max($center->onboarding_step, $step), 'saved' => true]);
    }

    private function center(Request $request): object
    {
        $center = DB::table('organization_memberships as m')->join('training_centers as c', 'c.id', '=', 'm.training_center_id')
            ->where('m.user_id', $request->user()->id)->where('m.status', 'active')->whereNull('c.deleted_at')->select('c.*')->first();
        abort_unless($center, 404);
        $center->whatsapp_consent = (bool) DB::table('whatsapp_center_preferences')->where('training_center_id', $center->id)->value('consent');
        return $center;
    }
}
