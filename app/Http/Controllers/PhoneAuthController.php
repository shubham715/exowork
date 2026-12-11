<?php
namespace App\Http\Controllers;

use App\Services\{AuthVerification, CommunicationSettings, WhatsAppCloud};
use App\Models\{Candidate, User};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB, Hash, RateLimiter};
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Str;

class PhoneAuthController extends Controller
{
    private function developmentMode(Request $request): bool
    {
        $hosts = ['localhost', '127.0.0.1', '::1', '[::1]'];
        return (bool) config('whatsapp.dev_mode', false)
            && app()->environment('local')
            && in_array(parse_url(config('app.url'), PHP_URL_HOST), $hosts, true)
            && in_array($request->getHost(), $hosts, true);
    }

    public function settings() { return response()->json(array_intersect_key(app(AuthVerification::class)->settings(), array_flip(['login_enabled', 'registration_enabled'])))->header('Cache-Control', 'no-store'); }
    public function registrationSession(Request $request) {
        $data = $request->validate(['role'=>'required|in:candidate,center,employer']);
        $token = $request->session()->get('registration_verifications.'.$data['role']);
        $proof = $token ? Cache::get('registration-proof:'.hash('sha256', $token)) : null;
        if (! $proof || $proof['role'] !== $data['role'] || app(AuthVerification::class)->phoneIsRegistered($proof['phone'])) {
            $request->session()->forget('registration_verifications.'.$data['role']);
            $proof = null;
        }
        return response()->json(['proof'=>$proof ? [...$proof, 'verification_token'=>$token, 'registration_url'=>$proof['role'] === 'candidate' ? \App\Services\CandidateProgress::resumeUrl($proof['phone']) : null] : null])->header('Cache-Control','no-store, private');
    }
    public function admin(Request $request) {
        abort_unless($request->user()?->hasPermission('masters.manage'), 403);
        if ($request->isMethod('put')) {
            $data = $request->validate(['login_enabled'=>'sometimes|boolean','registration_enabled'=>'sometimes|boolean','template_name'=>'sometimes|nullable|regex:/^[a-z0-9_]+$/|max:100','template_language'=>'sometimes|required|string|max:20','gupshup_template_id'=>'sometimes|nullable|string|max:100']);
            app(CommunicationSettings::class)->save('authentication', array_replace(app(AuthVerification::class)->settings(), $data));
        }
        return response()->json(app(AuthVerification::class)->settings())->header('Cache-Control', 'no-store');
    }
    public function send(Request $request) {
        $data = $request->validate(['phone'=>['required','regex:/^[6-9][0-9]{9}$/'],'role'=>'required|in:candidate,center,employer','purpose'=>'required|in:login,registration']);
        $settings = app(AuthVerification::class)->settings();
        abort_unless($settings[$data['purpose']==='login'?'login_enabled':'registration_enabled'], 403, 'WhatsApp verification is disabled.');
        if ($data['purpose'] === 'registration' && app(AuthVerification::class)->phoneIsRegistered($data['phone'])) {
            return response()->json(['message'=>AuthVerification::REGISTERED_PHONE, 'code'=>'PHONE_ALREADY_REGISTERED'], 422);
        }
        if ($data['purpose'] === 'login') {
            $role = app(\App\Services\PhoneLoginAccount::class)->resolveRole($data['phone'], $data['role']);
            if ($role) $data['role'] = $role;
            elseif (app(AuthVerification::class)->phoneIsRegistered($data['phone'])) {
                return response()->json(['message'=>'This account cannot use public phone login.'], 422);
            } else {
                abort_unless($settings['registration_enabled'], 403, 'Registration is disabled.');
                $data['purpose'] = 'registration';
            }
        }
        $key = 'phone-otp:'.hash('sha256', $data['phone']);
        if (RateLimiter::tooManyAttempts($key, 1)) {
            $retry = RateLimiter::availableIn($key);
            return response()->json(['message'=>'Please wait before requesting another code.', 'retry_after'=>$retry], 429)->header('Retry-After', $retry);
        }
        RateLimiter::hit($key, 60);
        $development = $this->developmentMode($request);
        $code = $development ? '123456' : (string) random_int(100000, 999999);
        $messageId = null;
        if (! $development) {
            app(CommunicationSettings::class)->apply();
            $messageId = app(\App\Services\WhatsAppOtpSender::class)->send($data['phone'], $data['purpose'], $code);
        }
        $id = Str::random(64);
        Cache::put('otp:'.$id, [...$data, 'development'=>$development, 'hash'=>Hash::make($code), 'session'=>hash('sha256',$request->session()->getId()), 'message_id'=>$messageId, 'issued_at'=>now()->timestamp], now()->addMinutes(5));
        return response()->json(['message'=>$development ? 'Local development: code is ready. Use 123456. No WhatsApp message was sent.' : 'We are sending your verification code to WhatsApp. It may take a moment.','delivery_status'=>$development ? 'delivered' : 'accepted','challenge_id'=>$id,'expires_in'=>300,'retry_after'=>60]);
    }
    public function status(Request $request) {
        $data = $request->validate(['challenge_id'=>'required|string|size:64']);
        $challenge = Cache::get('otp:'.$data['challenge_id']);
        abort_unless($challenge && hash_equals($challenge['session'], hash('sha256',$request->session()->getId())),422,'This code has expired. Request a new code.');
        if ($challenge['development'] ?? false) {
            abort_unless($this->developmentMode($request), 422, 'Request a new code.');
            return response()->json(['delivery_status'=>'delivered','message'=>'Local development: code is ready. Use 123456. No WhatsApp message was sent.'])->header('Cache-Control','no-store, private');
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
    public function verify(Request $request) {
        $data = $request->validate(['challenge_id'=>'required|string|size:64','code'=>'required|digits:6']);
        $key = 'otp:'.$data['challenge_id'];
        $lock = Cache::lock($key.':lock', 10);
        abort_unless($lock->get(), 429, 'Verification in progress. Please try again.');
        try {
            $challenge = Cache::get($key);
            abort_unless($challenge && hash_equals($challenge['session'], hash('sha256',$request->session()->getId())), 422, 'This code has expired. Request a new code.');
            abort_unless(app(AuthVerification::class)->settings()[$challenge['purpose']==='login'?'login_enabled':'registration_enabled'],403);
            if (RateLimiter::tooManyAttempts($key.':attempts',5)) { Cache::forget($key); abort(429,'Too many attempts. Request a new code.'); }
            RateLimiter::hit($key.':attempts',300);
            if ($challenge['development'] ?? false) abort_unless($this->developmentMode($request), 422, 'Request a new code.');
            abort_unless(Hash::check($data['code'],$challenge['hash']),422,'Incorrect verification code.');
            Cache::forget($key);
            if ($challenge['purpose']==='registration') {
                if (app(AuthVerification::class)->phoneIsRegistered($challenge['phone'])) {
                    return response()->json(['message'=>AuthVerification::REGISTERED_PHONE, 'code'=>'PHONE_ALREADY_REGISTERED'], 422);
                }
                $token = Str::random(64);
                Cache::put('registration-proof:'.hash('sha256',$token), ['phone'=>$challenge['phone'],'role'=>$challenge['role']], now()->addHours(2));
                $request->session()->put('registration_verifications.'.$challenge['role'], $token);
                return response()->json(['verification_token'=>$token,'phone'=>$challenge['phone'],'role'=>$challenge['role'],'registration_url'=>$challenge['role']==='candidate' ? \App\Services\CandidateProgress::resumeUrl($challenge['phone']) : '/register/'.($challenge['role']==='center'?'training-center':$challenge['role'])]);
            }
            $role = app(\App\Services\PhoneLoginAccount::class)->resolveRole($challenge['phone'], $challenge['role']);
            abort_unless($role, 422, 'This account is no longer available.');
            $request->merge(['role'=>$role,'identifier'=>$challenge['phone'],'remember'=>false]);
            return app(AuthSessionController::class)->store($request, true);
        } finally { $lock->release(); }
    }
}
