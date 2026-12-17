<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveCandidateDraftRequest;
use App\Models\CandidateDraft;
use App\Services\AuthVerification;
use App\Services\CandidateProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class CandidateDraftController extends Controller
{
    private function progressIdentity(\Illuminate\Http\Request $request): array
    {
        $token = $request->session()->get('registration_verifications.candidate');
        $verification = app(AuthVerification::class);
        $proof = $verification->registrationProof($request, 'candidate', $token);
        abort_unless($proof, 401, 'Verify your mobile number to resume registration.');
        abort_if($verification->phoneIsRegistered($proof['phone']), 409, 'Your profile is already registered. Please log in.');
        \Illuminate\Support\Facades\Cache::put('registration-proof:'.hash('sha256', $token), $proof, now()->addHours(2));
        $scope = $request->validate(['invite_token' => ['nullable', 'string', 'max:2048']])['invite_token'] ?? '';
        $accountPhone = $proof['test_account_phone'] ?? $proof['phone'];
        return [hash_hmac('sha256', 'candidate-progress:'.$accountPhone.':'.$scope, config('app.key')), $proof['phone'], CandidateProgress::phoneHash($accountPhone)];
    }

    private function photoUrl(\Illuminate\Http\Request $request, ?CandidateDraft $draft): ?string
    {
        if (! $draft?->photo_path) return null;
        return '/auth/candidate-progress/photo?'.http_build_query(['invite_token' => $request->input('invite_token', ''), 'v' => substr(hash('sha256', $draft->photo_path), 0, 16)]);
    }

    public function photo(\Illuminate\Http\Request $request)
    {
        [$hash, $phone, $phoneHash] = $this->progressIdentity($request);
        $draft = CandidateDraft::where('token_hash', $hash)->where('expires_at', '>', now())->first();
        if ($request->isMethod('get')) {
            abort_unless($draft?->photo_path && \Illuminate\Support\Facades\Storage::exists($draft->photo_path), 404);
            return \Illuminate\Support\Facades\Storage::response($draft->photo_path, 'profile.jpg', ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'], 'inline');
        }
        if ($request->isMethod('delete')) {
            if ($draft?->photo_path) \Illuminate\Support\Facades\Storage::delete($draft->photo_path);
            $draft?->update(['photo_path' => null]);
            return response()->json(['photo_url' => null]);
        }
        $request->validate(['photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'], 'name' => ['nullable', 'string', 'max:160']]);
        $bytes = app(\App\Services\ProfilePhoto::class)->thumbnail($request->file('photo'));
        $draft ??= CandidateDraft::updateOrCreate(['token_hash' => $hash], ['phone_hash' => $phoneHash, 'payload' => ['whatsapp' => $phone], 'last_step' => 1, 'expires_at' => now()->addDays(30)]);
        $name = Str::slug((string) $request->input('name')) ?: 'candidate';
        $path = app(\App\Services\ProfilePhoto::class)->store($bytes, 'candidate-drafts/'.$hash.'/'.$name.'-draft-'.$draft->id.'-'.Str::uuid().'-profile.jpg');
        $old = $draft->photo_path;
        try {$draft->update(['photo_path' => $path, 'expires_at' => now()->addDays(30)]);}
        catch (\Throwable $error) {\Illuminate\Support\Facades\Storage::delete($path); throw $error;}
        if ($old) \Illuminate\Support\Facades\Storage::delete($old);
        return response()->json(['photo_url' => $this->photoUrl($request, $draft)])->header('Cache-Control', 'private, no-store');
    }

    public function progress(\Illuminate\Http\Request $request): JsonResponse
    {
        [$hash, $phone, $phoneHash] = $this->progressIdentity($request);
        $draft = CandidateDraft::where('token_hash', $hash)->where('expires_at', '>', now())->first();
        if ($request->isMethod('put')) {
            $validated = $request->validate(['data' => ['required', 'array'], 'last_step' => ['required', 'integer', 'between:1,5']]);
            $draft = CandidateDraft::updateOrCreate(['token_hash' => $hash], [
                'phone_hash' => $phoneHash,
                'payload' => [...Arr::only($validated['data'], [...self::ALLOWED_FIELDS, 'aadhaar']), 'whatsapp' => $phone, '_invite_token' => (string) $request->input('invite_token', '')],
                'last_step' => $validated['last_step'], 'registration_source' => 'public', 'expires_at' => now()->addDays(30),
            ]);
        }
        if ($request->isMethod('delete')) {
            if ($draft?->photo_path) \Illuminate\Support\Facades\Storage::delete($draft->photo_path);
            $draft?->delete();
            $draft = null;
        }
        return response()->json(['draft' => $draft ? ['data' => Arr::except($draft->payload, ['_invite_token']), 'last_step' => $draft->last_step, 'saved_at' => $draft->updated_at->toISOString(), 'photo_url' => $this->photoUrl($request, $draft)] : null])->header('Cache-Control', 'no-store, private');
    }

    private const ALLOWED_FIELDS = [
        'personalSection', 'fullName', 'firstName', 'lastName', 'whatsapp', 'alternate', 'email', 'gender', 'dateOfBirth',
        'qualification', 'education', 'state', 'district', 'latitude', 'longitude', 'placeId', 'locationSource', 'sameAddress', 'currentLocation', 'permanentLocation',
        'preferredLocations', 'relocation', 'skills', 'skillOptionIds', 'experienceType', 'experienceDetails', 'recentCompany', 'workStartedMonth',
        'salary', 'availability', 'industry', 'languages', 'trainingStatus', 'trainingPartner',
        'trainingCenter', 'batchCode', 'batchEndDate', 'locationConsent', 'photoConsent',
        'callConsent', 'smsConsent', 'whatsappConsent', 'emailConsent',
    ];

    public function show(string $token): JsonResponse
    {
        $draft = $this->findActive($token);

        return response()->json([
            'draft' => [
                'data' => $draft->payload,
                'last_step' => $draft->last_step,
                'saved_at' => $draft->updated_at->toIso8601String(),
                'expires_at' => $draft->expires_at->toIso8601String(),
            ],
        ]);
    }

    public function store(SaveCandidateDraftRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $token = $validated['token'] ?? Str::random(64);
        $hash = hash('sha256', $token);
        $draft = CandidateDraft::query()->where('token_hash', $hash)->first();

        if (! empty($validated['token']) && ! $draft) {
            abort(404, 'This draft is no longer available.');
        }

        $draft ??= new CandidateDraft(['token_hash' => $hash]);
        $draft->fill([
            'payload' => Arr::only($validated['data'], self::ALLOWED_FIELDS),
            'last_step' => $validated['last_step'],
            'registration_source' => $validated['registration_source'],
            'expires_at' => now()->addDays(30),
        ])->save();

        return response()->json([
            'message' => 'Draft saved securely.',
            'draft' => [
                'token' => $token,
                'saved_at' => $draft->updated_at->toIso8601String(),
                'expires_at' => $draft->expires_at->toIso8601String(),
            ],
        ], $draft->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(string $token): JsonResponse
    {
        $this->findActive($token)->delete();

        return response()->json(['message' => 'Draft deleted.']);
    }

    private function findActive(string $token): CandidateDraft
    {
        abort_unless(strlen($token) === 64, 404);

        return CandidateDraft::query()
            ->where('token_hash', hash('sha256', $token))
            ->where('expires_at', '>', now())
            ->firstOrFail();
    }
}
