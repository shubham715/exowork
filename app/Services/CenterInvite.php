<?php
namespace App\Services;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
class CenterInvite
{
    public static function token(int $centerId, int $batchId): string
    {
        return Crypt::encryptString(json_encode(['center' => $centerId, 'batch' => $batchId]));
    }

    public static function resolve(string $token): object
    {
        try { $payload = json_decode(Crypt::decryptString($token), true, 512, JSON_THROW_ON_ERROR);
            if (!is_array($payload) || empty($payload['center']) || empty($payload['batch'])) throw new \RuntimeException();
            $id = $payload['center']; }
        catch (\Throwable $e) { throw ValidationException::withMessages(['invite_token' => 'This invitation is invalid.']); }
        $center = DB::table('training_centers')->leftJoin('training_partners', 'training_partners.id', '=', 'training_centers.training_partner_id')
            ->where('training_centers.id', $id)->whereNull('training_centers.deleted_at')
            ->select('training_centers.id', 'training_centers.name', 'training_centers.training_partner_id', 'training_partners.name as partner_name')->first();
        if (!$center) throw ValidationException::withMessages(['invite_token' => 'This training center is no longer accepting registrations.']);
        $batch = DB::table('training_batches')->where('training_center_id', $center->id)->where('id', $payload['batch'])->first();
        if (!$batch || $batch->status === 'cancelled') throw ValidationException::withMessages(['invite_token' => 'This batch invitation is no longer available.']);
        $center->batch = $batch;
        return $center;
    }
}
