<?php

namespace App\Services;

use App\Models\CandidateDraft;

class CandidateProgress
{
    public static function phoneHash(string $phone): string
    {
        return hash_hmac('sha256', 'candidate-phone:'.$phone, config('app.key'));
    }

    public static function resumeUrl(string $phone): string
    {
        $draft = CandidateDraft::where('phone_hash', self::phoneHash($phone))
            ->where('expires_at', '>', now())->latest('updated_at')->first();
        $invite = $draft?->payload['_invite_token'] ?? '';
        if (! $draft) return '/register/candidate';
        $query = $invite ? ['invite' => $invite] : [];
        $query['step'] = max(1, min(5, (int) $draft->last_step));
        if ($query['step'] === 1 && ($draft->payload['personalSection'] ?? '') === 'education') $query['section'] = 'education';
        return '/register/candidate?'.http_build_query($query, '', '&', PHP_QUERY_RFC3986);
    }
}
