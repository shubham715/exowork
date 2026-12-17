<?php
namespace App\Http\Controllers;

use App\Services\{AuthVerification, CandidateProgress, CommunicationSettings, PhoneLoginAccount, PublicAccount, WhatsAppOtpSender};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB, Hash, RateLimiter};
use Illuminate\Support\Str;

class PhoneAuthController extends Controller
{
    private function developmentMode(Request $request): bool
    {
        return (bool) config('whatsapp.dev_mode', false)
            && app(AuthVerification::class)->localPhoneTesting($request);
    }

    public function settings() { return response()->json(array_intersect_key(app(AuthVerification::class)->settings(), array_flip(['login_enabled', 'registration_enabled'])))->header('Cache-Control', 'no-store'); }
    public function registrationSession(Request $request) {
        $data = $request->validate(['role'=>'required|in:candidate,center,employer']);
        $token = $request->session()->get('registration_verifications.'.$data['role']);
        $verification = app(AuthVerification::class);
        $proof = $verification->registrationProof($request, $data['role'], $token);
        if (! $proof || $verification->phoneIsRegistered($proof['phone'])) {
            $request->session()->forget('registration_verifications.'.$data['role']);
            $proof = null;
        }
        return response()->json(['proof'=>$proof ? [
            'phone' => $proof['phone'], 'role' => $proof['role'], 'verification_token' => $token,
            'registration_url' => $proof['role'] === 'candidate' ? CandidateProgress::resumeUrl($proof['test_account_phone'] ?? $proof['phone']) : null,
        ] : null])->header('Cache-Control','no-store, private');
    }
    public function admin(Request $request) {
        abort_unless($request->user()?->hasPermission('masters.manage'), 403);
        $verification = app(AuthVerification::class);
        $local = $verification->localPhoneTesting($request);
        if ($request->isMethod('put')) {
            $data = $request->validate([
                'login_enabled'=>'sometimes|boolean','registration_enabled'=>'sometimes|boolean',
                'template_name'=>'sometimes|nullable|regex:/^[a-z0-9_]+$/|max:100',
                'template_language'=>'sometimes|required|string|max:20','gupshup_template_id'=>'sometimes|nullable|string|max:100',
                'test_phone_numbers' => ['sometimes', 'array', 'list', 'max:3'],
                'test_phone_numbers.*' => ['required', 'string', 'regex:/^[6-9][0-9]{9}$/', 'distinct'],
                'test_phone_whatsapp_numbers' => ['sometimes', 'array', 'list', 'max:3'],
                'test_phone_whatsapp_numbers.*' => ['required', 'string', 'distinct', 'in_array:test_phone_numbers.*'],
                'test_phone_send_whatsapp' => ['sometimes', 'boolean'],
            ]);
            if (array_key_exists('test_phone_numbers', $data) || array_key_exists('test_phone_send_whatsapp', $data)) {
                foreach ($data['test_phone_numbers'] ?? [] as $index => $phone) {
                    if ($verification->phoneIsRegistered($phone)) {
                        return response()->json([
                            'message' => __('test_phone.already_registered'), 'code' => 'TEST_PHONE_IN_USE',
                            'errors' => ['test_phone_numbers.'.$index => [__('test_phone.already_registered')]],
                            'phone' => $phone, 'accounts' => app(TestPhoneAccountController::class)->conflicts($request, $phone),
                        ], 422)->header('Cache-Control', 'no-store, private');
                    }
                }
            }
            $settings = array_replace($verification->settings(), $data);
            if (isset($data['test_phone_send_whatsapp']) && ! isset($data['test_phone_whatsapp_numbers'])) {
                $settings['test_phone_whatsapp_numbers'] = $data['test_phone_send_whatsapp'] ? $settings['test_phone_numbers'] : [];
            }
            $settings['test_phone_whatsapp_numbers'] = array_values(array_intersect($settings['test_phone_whatsapp_numbers'], $settings['test_phone_numbers']));
            app(CommunicationSettings::class)->save('authentication', $settings);
        }
        $settings = $verification->settings();
        return response()->json([...$settings, 'test_phone_fixed_code' => $local])->header('Cache-Control', 'no-store, private');
    }
    public function send(Request $request) {
        $data = $request->validate(['phone'=>['required','regex:/^[6-9][0-9]{9}$/'],'role'=>'required|in:candidate,center,employer','purpose'=>'required|in:login,registration']);
        $data['phone'] = (string) $data['phone'];
        $verification = app(AuthVerification::class);
        $accounts = app(PhoneLoginAccount::class);
        $settings = $verification->settings();
        $testPhone = $verification->isTestPhone($data['phone'], $settings);
        abort_unless($settings[$data['purpose']==='login'?'login_enabled':'registration_enabled'], 403, 'WhatsApp verification is disabled.');
        if ($data['purpose'] === 'registration' && app(AuthVerification::class)->phoneIsRegistered($data['phone'])) {
            return response()->json(['message'=>AuthVerification::REGISTERED_PHONE, 'code'=>'PHONE_ALREADY_REGISTERED'], 422);
        }
        if ($data['purpose'] === 'login') {
            $role = $testPhone
                ? ($accounts->latestTestAccountPhone($data['phone'], $data['role']) ? $data['role'] : null)
                : $accounts->resolveRole($data['phone'], $data['role']);
            if ($role) $data['role'] = $role;
            elseif ($verification->phoneIsRegistered($data['phone'])) {
                return response()->json(['message'=>'This account cannot use public phone login.'], 422);
            } else {
                abort_unless($settings['registration_enabled'], 403, 'Registration is disabled.');
                $data['purpose'] = 'registration';
            }
        }
        $key = 'phone-otp:'.hash('sha256', $data['phone']);
        if (! $testPhone && RateLimiter::tooManyAttempts($key, 1)) {
            $retry = RateLimiter::availableIn($key);
            return response()->json(['message'=>'Please wait before requesting another code.', 'retry_after'=>$retry], 429)->header('Retry-After', $retry);
        }
        if (! $testPhone) RateLimiter::hit($key, 60);
        $development = ! $testPhone && $this->developmentMode($request);
        $fixedTestCode = $testPhone && $verification->fixedCode($data['phone'], $settings);
        $sendWhatsApp = ! $development && ! $fixedTestCode;
        $code = $development || $fixedTestCode ? '123456' : (string) random_int(100000, 999999);
        $messageId = null;
        if ($sendWhatsApp) {
            app(CommunicationSettings::class)->apply();
            $messageId = app(WhatsAppOtpSender::class)->send($data['phone'], $data['purpose'], $code);
        }
        $id = Str::random(64);
        Cache::put('otp:'.$id, [...$data, 'development'=>$development, 'test_phone'=>$testPhone, 'fixed_test_code'=>$fixedTestCode, 'hash'=>Hash::make($code), 'session'=>hash('sha256',$request->session()->getId()), 'message_id'=>$messageId, 'issued_at'=>now()->timestamp], now()->addMinutes(5));
        return response()->json(['message'=>$sendWhatsApp ? 'We are sending your verification code to WhatsApp. It may take a moment.' : __('test_phone.code_ready'),'delivery_status'=>$sendWhatsApp ? 'accepted' : 'delivered','fixed_test_code'=>$fixedTestCode || $development,'challenge_id'=>$id,'expires_in'=>300,'retry_after'=>$testPhone ? 0 : 60]);
    }
    public function status(Request $request) {
        $data = $request->validate(['challenge_id'=>'required|string|size:64']);
        $challenge = Cache::get('otp:'.$data['challenge_id']);
        abort_unless($challenge && hash_equals($challenge['session'], hash('sha256',$request->session()->getId())),422,'This code has expired. Request a new code.');
        $this->checkTestChallenge($request, $challenge, app(AuthVerification::class)->settings());
        if (($challenge['development'] ?? false) || (($challenge['test_phone'] ?? false) && ! isset($challenge['message_id']))) {
            return response()->json(['delivery_status'=>'delivered','message'=>__('test_phone.code_ready')])->header('Cache-Control','no-store, private');
        }
        $message = isset($challenge['message_id']) ? DB::table('whatsapp_messages')->find($challenge['message_id']) : null;
        $status = $message?->status ?? 'unknown';
        $text = match ($status) {
            'delivered','read' => 'Your code has been delivered. Check WhatsApp to continue.',
            'failed' => 'WhatsApp could not deliver your code. Check your number and request a new code. If this continues, contact EXOWORK support.',
            default => now()->timestamp - ($challenge['issued_at'] ?? 0) >= 30
                ? 'Delivery has not been confirmed yet. If no code arrived, you can resend it when the timer ends or change your number.'
                : 'We’re sending your verification code to WhatsApp. It may take a moment.',
        };
        return response()->json(['delivery_status'=>$status,'message'=>$text])->header('Cache-Control','no-store, private');
    }

    private function checkTestChallenge(Request $request, array $challenge, array $settings): void
    {
        if ($challenge['development'] ?? false) {
            abort_unless($this->developmentMode($request), 422, __('test_phone.request_new_code'));
        }
        if ($challenge['test_phone'] ?? false) {
            $verification = app(AuthVerification::class);
            abort_unless(
                $verification->isTestPhone($challenge['phone'], $settings)
                    && ($challenge['fixed_test_code'] ?? true) === $verification->fixedCode($challenge['phone'], $settings),
                422, __('test_phone.request_new_code')
            );
        }
    }

    public function verify(Request $request) {
        $data = $request->validate(['challenge_id'=>'required|string|size:64','code'=>'required|digits:6']);
        $key = 'otp:'.$data['challenge_id'];
        $lock = Cache::lock($key.':lock', 10);
        abort_unless($lock->get(), 429, 'Verification in progress. Please try again.');
        try {
            $challenge = Cache::get($key);
            abort_unless($challenge && hash_equals($challenge['session'], hash('sha256',$request->session()->getId())), 422, 'This code has expired. Request a new code.');
            $verification = app(AuthVerification::class);
            $settings = $verification->settings();
            abort_unless($settings[$challenge['purpose']==='login'?'login_enabled':'registration_enabled'],403);
            if (RateLimiter::tooManyAttempts($key.':attempts',5)) { Cache::forget($key); abort(429,'Too many attempts. Request a new code.'); }
            RateLimiter::hit($key.':attempts',300);
            $this->checkTestChallenge($request, $challenge, $settings);
            abort_unless(Hash::check($data['code'],$challenge['hash']),422,'Incorrect verification code.');
            Cache::forget($key);
            $accounts = app(PhoneLoginAccount::class);
            if ($challenge['purpose'] === 'login' && ($challenge['test_phone'] ?? false)) {
                $role = $challenge['role'];
                $phone = $accounts->latestTestAccountPhone($challenge['phone'], $role);
                if ($phone) {
                    $account = app(PublicAccount::class)->forCode($role, 'phone', $phone);
                    abort_unless($account, 422, __('test_phone.account_unavailable'));

                    return app(AuthSessionController::class)->signIn($request, $account, $role);
                }
                // The test account may have been removed while the code was in transit.
                abort_unless($settings['registration_enabled'], 403, 'Registration is disabled.');
                $challenge['purpose'] = 'registration';
            }
            if ($challenge['purpose']==='registration') {
                if (app(AuthVerification::class)->phoneIsRegistered($challenge['phone'])) {
                    return response()->json(['message'=>AuthVerification::REGISTERED_PHONE, 'code'=>'PHONE_ALREADY_REGISTERED'], 422);
                }
                $token = Str::random(64);
                $proof = ['phone' => $challenge['phone'], 'role' => $challenge['role']];
                if ($challenge['test_phone'] ?? false) {
                    $proof['fixed_test_code'] = $challenge['fixed_test_code'] ?? true;
                    do {
                        $proof['test_account_phone'] = '0'.random_int(10000000000000, 99999999999999);
                    } while ($verification->phoneIsRegistered($proof['test_account_phone']));
                }
                Cache::put('registration-proof:'.hash('sha256',$token), $proof, now()->addHours(2));
                $request->session()->put('registration_verifications.'.$challenge['role'], $token);
                return response()->json(['verification_token'=>$token,'phone'=>$challenge['phone'],'role'=>$challenge['role'],'registration_url'=>$challenge['role']==='candidate' ? CandidateProgress::resumeUrl($proof['test_account_phone'] ?? $proof['phone']) : '/register/'.($challenge['role']==='center'?'training-center':$challenge['role'])]);
            }
            $role = $accounts->resolveRole($challenge['phone'], $challenge['role']);
            abort_unless($role, 422, 'This account is no longer available.');
            $request->merge(['role'=>$role,'identifier'=>$challenge['phone'],'remember'=>false]);
            return app(AuthSessionController::class)->store($request, true);
        } finally { $lock->release(); }
    }
}
