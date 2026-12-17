<?php
namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB};
use Illuminate\Validation\ValidationException;

class AuthVerification
{
    public function settings(): array
    {
        return array_replace([
            'login_enabled' => true, 'registration_enabled' => true, 'template_name' => '',
            'template_language' => 'en_US', 'gupshup_template_id' => '',
            'test_phone_numbers' => [], 'test_phone_send_whatsapp' => false,
        ], app(CommunicationSettings::class)->get('authentication'));
    }

    public const REGISTERED_PHONE = 'This mobile number is already registered. Log in or use a different number.';

    public function phoneIsRegistered(string $phone): bool
    {
        return DB::table('candidates')->where('whatsapp', $phone)->exists()
            || DB::table('users')->where('phone', $phone)->exists();
    }

    public function localPhoneTesting(Request $request): bool
    {
        $hosts = ['localhost', '127.0.0.1', '::1', '[::1]'];

        return app()->environment('local')
            && in_array(parse_url(config('app.url'), PHP_URL_HOST), $hosts, true)
            && in_array($request->getHost(), $hosts, true)
            && in_array($request->server('REMOTE_ADDR'), ['127.0.0.1', '::1', '::ffff:127.0.0.1'], true);
    }

    public function isTestPhone(string $phone, array $settings): bool
    {
        return in_array($phone, $settings['test_phone_numbers'], true)
            && ! $this->phoneIsRegistered($phone);
    }

    public function registrationProof(Request $request, string $role, ?string $token): ?array
    {
        $proof = $token ? Cache::get('registration-proof:'.hash('sha256', $token)) : null;
        if (! $proof || $proof['role'] !== $role) {
            return null;
        }

        if (isset($proof['test_account_phone']) && (
            ! $request->hasSession()
            || $request->session()->get('registration_verifications.'.$role) !== $token
            || (($proof['fixed_test_code'] ?? true) && ! $this->localPhoneTesting($request))
            || ! $this->isTestPhone($proof['phone'], $this->settings())
            || $this->phoneIsRegistered($proof['test_account_phone'])
        )) {
            return null;
        }

        return $proof;
    }

    public function requireRegistration(Request $request, string $role, string $phone): ?string
    {
        if ($phone !== '' && $this->phoneIsRegistered($phone)) {
            throw ValidationException::withMessages([$role === 'candidate' ? 'whatsapp' : 'phone' => self::REGISTERED_PHONE]);
        }

        $settings = $this->settings();
        $token = (string) $request->input('verification_token');
        $proof = $this->registrationProof($request, $role, $token);
        if (! $settings['registration_enabled'] && $token === '' && ! $this->isTestPhone($phone, $settings)) {
            return null;
        }
        if (! $proof || $proof['phone'] !== $phone || (isset($proof['test_account_phone']) && ! $settings['registration_enabled'])) {
            throw ValidationException::withMessages(['phone' => 'Verify your WhatsApp number before registering.', 'whatsapp' => 'Verify your WhatsApp number before registering.']);
        }

        return $proof['test_account_phone'] ?? null;
    }

    public function consume(Request $request): void
    {
        Cache::forget('registration-proof:'.hash('sha256', (string)$request->input('verification_token')));
        if ($request->hasSession()) {
            foreach (['candidate', 'employer', 'center'] as $role) {
                if ($request->session()->get('registration_verifications.'.$role) === $request->input('verification_token')) {
                    $request->session()->forget('registration_verifications.'.$role);
                }
            }
        }
    }
}
