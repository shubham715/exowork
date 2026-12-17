<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AuthVerification;
use App\Services\CommunicationSettings;
use App\Services\PublicAccount;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, Hash, Log, Password, RateLimiter};
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

class AccountCodeController extends Controller
{
    public function __construct(private PublicAccount $accounts) {}

    public function send(Request $request): JsonResponse
    {
        $data = $request->validate([
            'purpose' => 'required|in:login,reset',
            'role' => 'required|in:candidate,employer,center',
            'channel' => ['required', Rule::in($request->input('purpose') === 'reset' ? ['email', 'whatsapp'] : ['email'])],
            'email' => ['exclude_unless:channel,email', 'required', 'email', 'max:255'],
            'phone' => ['exclude_unless:channel,whatsapp', 'required', 'regex:/^[6-9][0-9]{9}$/'],
        ]);
        $isEmail = $data['channel'] === 'email';
        $contact = $isEmail ? strtolower($data['email']) : $data['phone'];
        app(CommunicationSettings::class)->apply();
        if ($isEmail && config('mail.default') === 'log') {
            return $this->error('email_unavailable', 503);
        }

        $testMode = $isEmail ? null : app(AuthVerification::class)->testMode((string) $contact);
        $limit = 'account-code:'.hash('sha256', $data['channel'].'|'.$contact);
        if ($testMode === null && RateLimiter::tooManyAttempts($limit, 1)) {
            return $this->error('wait', 429)->header('Retry-After', RateLimiter::availableIn($limit));
        }
        if ($testMode === null) RateLimiter::hit($limit, 60);

        $account = $this->accounts->forCode($data['role'], $data['channel'], $contact, $testMode);
        $code = $testMode ? '123456' : (string) random_int(100000, 999999);
        $hash = Hash::make($code);
        if ($account && ! $testMode) {
            try {
                app(\App\Services\AccountCodeDelivery::class)->send($data['channel'], $isEmail ? $account->email : $contact, $data['purpose'], $code);
            } catch (Throwable) {
                Log::warning('Account code delivery failed.', ['channel' => $data['channel'], 'purpose' => $data['purpose']]);
                $account = null;
            }
        }

        $id = Str::random(64);
        $slot = 'account_code.'.$data['purpose'];
        if ($previous = $request->session()->get($slot)) {
            Cache::forget('account-code-challenge:'.$previous);
        }
        Cache::put('account-code-challenge:'.$id, [
            'role' => $data['role'], 'purpose' => $data['purpose'], 'channel' => $data['channel'], 'contact' => $contact, 'test_mode' => $testMode,
            'account' => $account?->getKey(), 'password' => hash('sha256', (string) $account?->password),
            'hash' => $hash, 'attempts' => 0, 'expires_at' => now()->addMinutes(5),
        ], now()->addMinutes(5));
        $request->session()->put($slot, $id);

        return response()->json(['challenge_id' => $id, 'retry_after' => $testMode === null ? 60 : 0, 'fixed_test_code' => $testMode === true])->header('Cache-Control', 'no-store, private');
    }

    public function verify(Request $request, AuthSessionController $sessions): JsonResponse
    {
        $data = $request->validate([
            'purpose' => 'required|in:login,reset',
            'challenge_id' => 'required|string|alpha_num:ascii|size:64',
            'code' => 'required|digits:6',
        ]);
        $id = $data['challenge_id'];
        $slot = 'account_code.'.$data['purpose'];
        $key = 'account-code-challenge:'.$id;
        $challenge = $request->session()->get($slot) === $id ? Cache::get($key) : null;
        if (! $challenge || $challenge['expires_at']->isPast()) {
            return $this->error('code_expired');
        }

        if (! Hash::check($data['code'], $challenge['hash']) || ! $challenge['account']) {
            if (++$challenge['attempts'] >= 5) {
                Cache::forget($key);
                return $this->error('code_expired');
            }
            Cache::put($key, $challenge, $challenge['expires_at']);
            return $this->error('wrong_code');
        }

        $request->session()->forget($slot);
        Cache::forget($key);
        $account = $this->accounts->forCode($challenge['role'], $challenge['channel'], $challenge['contact'], $challenge['test_mode'] ?? null);
        if ($account?->getKey() !== $challenge['account'] || hash('sha256', (string) $account?->password) !== $challenge['password']) {
            return $this->error('code_expired');
        }
        if ($data['purpose'] === 'login') {
            return $sessions->signIn($request, $account, $challenge['role']);
        }

        $token = Str::random(64);
        unset($challenge['hash'], $challenge['attempts'], $challenge['purpose']);
        $request->session()->put('account_password_reset', [
            ...$challenge, 'token' => hash('sha256', $token), 'expires_at' => now()->addMinutes(10)->timestamp,
        ]);

        return response()->json(['reset_token' => $token])->header('Cache-Control', 'no-store, private');
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'reset_token' => 'required|string|alpha_num:ascii|size:64',
            'password' => 'required|string|min:8|max:72|confirmed',
        ]);
        $proof = $request->session()->get('account_password_reset');
        if (! $proof || $proof['expires_at'] <= now()->timestamp || ! hash_equals($proof['token'], hash('sha256', $data['reset_token']))) {
            return $this->error('reset_expired');
        }

        $account = $this->accounts->forCode($proof['role'], $proof['channel'], $proof['contact'], $proof['test_mode'] ?? null);
        if ($account?->getKey() !== $proof['account'] || hash('sha256', (string) $account?->password) !== $proof['password']) {
            return $this->error('reset_expired');
        }

        $changed = $account->newQuery()->whereKey($account->getKey())->where('password', $account->password)->update([
            'password' => Hash::make($data['password']), 'remember_token' => Str::random(60),
        ]);
        $request->session()->forget('account_password_reset');
        if (! $changed) {
            return $this->error('reset_expired');
        }
        if ($account instanceof User) {
            Password::broker()->deleteToken($account);
        }
        event(new PasswordReset($account));

        return response()->json(['message' => __('account_code.password_changed')]);
    }

    private function error(string $code, int $status = 422): JsonResponse
    {
        return response()->json(['code' => $code, 'message' => __('account_code.'.$code)], $status);
    }
}
