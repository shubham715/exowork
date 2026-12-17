<?php

namespace App\Http\Controllers;

use App\Models\{Candidate, User};
use App\Services\{AccountCodeDelivery, AccountImpersonation, AuthVerification, CommunicationSettings, PublicAccount};
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\{Hash, Password, RateLimiter};
use Illuminate\Support\Str;
use Throwable;

class ProfilePasswordController extends Controller
{
    private const SLOT = 'profile_password_code';

    private function account(Request $request): Candidate|User
    {
        $account = $request->user();
        abort_if($request->session()->has(AccountImpersonation::KEY)
            || ($request->user('web') && $request->user('candidate'))
            || ($account instanceof Candidate ? $account->profile_status : $account->status) !== 'active', 403);

        return $account;
    }

    private function contacts(Candidate|User $account): array
    {
        $phone = $account instanceof Candidate ? $account->whatsapp : $account->phone;
        if ($account->test_phone && str_starts_with((string) $phone, '0')
            && app(AuthVerification::class)->testMode($account->test_phone) !== null) {
            $phone = $account->test_phone;
        }
        return array_filter([
            'whatsapp' => preg_match('/^[6-9][0-9]{9}$/D', (string) $phone) ? $phone : null,
            'email' => filter_var($account->email, FILTER_VALIDATE_EMAIL),
        ]);
    }

    private function minimum(Candidate|User $account): int
    {
        return $account instanceof User && app(PublicAccount::class)->isBackendMember($account) ? 10 : 8;
    }

    public function show(Request $request): JsonResponse
    {
        $account = $this->account($request);
        return response()->json([
            'has_password' => filled($account->password),
            'minimum' => $this->minimum($account),
            'channels' => filled($account->password) ? [] : array_keys($this->contacts($account)),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function send(Request $request, AccountCodeDelivery $delivery): JsonResponse
    {
        $account = $this->account($request);
        $channel = $request->validate(['channel' => 'required|in:email,whatsapp'])['channel'];
        $contact = $this->contacts($account)[$channel] ?? null;
        if (filled($account->password) || !$contact) {
            return $this->error('unavailable');
        }

        $testMode = $channel === 'whatsapp' && $account->test_phone === $contact
            ? app(AuthVerification::class)->testMode($contact) : null;
        $limit = 'account-code:'.hash('sha256', $channel.'|'.strtolower($contact));
        if ($testMode === null && !RateLimiter::attempt($limit, 1, fn () => true, 60)) {
            return $this->error('wait', 429);
        }
        $code = $testMode ? '123456' : (string) random_int(100000, 999999);
        try {
            app(CommunicationSettings::class)->apply();
            if ($channel === 'email' && config('mail.default') === 'log') {
                return $this->error('delivery', 503);
            }
            if (! $testMode) $delivery->send($channel, $contact, 'setup', $code);
        } catch (Throwable) {
            return $this->error('delivery', 503);
        }
        $request->session()->put(self::SLOT, [
            'account' => $account->getTable().':'.$account->getKey(),
            'test_mode' => $testMode, 'channel' => $channel, 'contact' => $contact, 'hash' => Hash::make($code),
            'expires' => now()->addMinutes(5)->timestamp, 'attempts' => 0,
        ]);

        return response()->json(['sent' => true, 'fixed_test_code' => $testMode === true, 'retry_after' => $testMode === null ? 60 : 0]);
    }

    public function update(Request $request): JsonResponse
    {
        $account = $this->account($request);
        $password = $request->input('password');
        if (!is_string($password) || blank($password) || mb_strlen($password) < $this->minimum($account)
            || strlen($password) > 72 || str_contains($password, "\0")) {
            return $this->error('invalid_password');
        }
        if ($password !== $request->input('password_confirmation')) {
            return $this->error('mismatch');
        }

        $query = $account->newQuery()->whereKey($account->getKey())->where('password', $account->password);
        if (filled($account->password)) {
            $current = $request->input('current_password');
            if (!is_string($current) || !Hash::check($current, $account->password)) {
                return $this->error('incorrect');
            }
            if (Hash::check($password, $account->password)) {
                return $this->error('unchanged');
            }
        } else {
            $proof = $request->session()->pull(self::SLOT);
            if (!$proof || $proof['expires'] <= now()->timestamp
                || $proof['account'] !== $account->getTable().':'.$account->getKey()
                || ($this->contacts($account)[$proof['channel']] ?? null) !== $proof['contact']) {
                return $this->error('code_expired');
            }
            $code = $request->input('code');
            if (!is_string($code) || !preg_match('/^[0-9]{6}$/D', $code) || !Hash::check($code, $proof['hash'])) {
                if (++$proof['attempts'] >= 5) {
                    return $this->error('code_expired');
                }
                $request->session()->put(self::SLOT, $proof);
                return $this->error('wrong_code');
            }
            $field = $proof['channel'] === 'email' ? 'email' : ($account instanceof Candidate ? 'whatsapp' : 'phone');
            if (isset($proof['test_mode'])) {
                if (! app(AuthVerification::class)->validTestMode($proof['contact'], $proof['test_mode'])) {
                    return $this->error('code_expired');
                }
                $query->where('test_phone', $proof['contact'])->where($field, $account->{$field});
            } else {
                $query->where($field, $proof['contact']);
            }
        }

        if (!$query->where($account instanceof Candidate ? 'profile_status' : 'status', 'active')->update([
            'password' => Hash::make($password), 'remember_token' => Str::random(60),
        ])) {
            return $this->error('unavailable', 409);
        }
        $account->refresh();
        if ($account instanceof User) {
            Password::broker()->deleteToken($account);
        }
        $request->session()->forget([self::SLOT, 'account_password_reset']);
        $request->session()->migrate(true);
        event(new PasswordReset($account));

        return response()->json(['saved' => true]);
    }

    private function error(string $code, int $status = 422): JsonResponse
    {
        return response()->json(['code' => $code, 'message' => __('account_code.'.$code)], $status);
    }
}
