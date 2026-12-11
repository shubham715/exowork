<?php
namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache, DB};
use Illuminate\Validation\ValidationException;

class AuthVerification
{
    public function settings(): array
    {
        return array_replace(['login_enabled' => true, 'registration_enabled' => true, 'template_name' => '', 'template_language' => 'en_US', 'gupshup_template_id' => ''], app(CommunicationSettings::class)->get('authentication'));
    }

    public const REGISTERED_PHONE = 'This mobile number is already registered. Log in or use a different number.';

    public function phoneIsRegistered(string $phone): bool
    {
        return DB::table('candidates')->where('whatsapp', $phone)->exists()
            || DB::table('users')->where('phone', $phone)->exists();
    }

    public function requireRegistration(Request $request, string $role, string $phone): void
    {
        if ($phone !== '' && $this->phoneIsRegistered($phone)) {
            throw ValidationException::withMessages([$role === 'candidate' ? 'whatsapp' : 'phone' => self::REGISTERED_PHONE]);
        }

        if (!$this->settings()['registration_enabled']) return;
        $proof = Cache::get('registration-proof:'.hash('sha256', (string)$request->input('verification_token')));
        if (!$proof || $proof['role'] !== $role || $proof['phone'] !== $phone) {
            throw ValidationException::withMessages(['phone' => 'Verify your WhatsApp number before registering.', 'whatsapp' => 'Verify your WhatsApp number before registering.']);
        }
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
