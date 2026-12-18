<?php

namespace App\Services;

use App\Models\{Candidate, User};
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoAccounts
{
    public const RETIRED = 'demo_retired';

    public function isDemo(Candidate|User $account): bool
    {
        $alias = $account instanceof Candidate ? $account->whatsapp : $account->phone;

        return preg_match('/^[6-9][0-9]{9}$/D', (string) $account->test_phone)
            && preg_match('/^0[0-9]{14}$/D', (string) $alias);
    }

    public function expireIdle(): void
    {
        $cutoff = now()->subMinutes(config('session.lifetime'));
        foreach ([Candidate::class, User::class] as $model) {
            $model::whereNotNull('test_phone')->where('updated_at', '<=', $cutoff)
                ->eachById(fn ($account) => $this->retire($account, $cutoff));
        }
    }

    public function retire(Candidate|User $account, ?\DateTimeInterface $cutoff = null): void
    {
        if (! $this->isDemo($account)) return;

        DB::transaction(function () use ($account, $cutoff) {
            $current = $account->newQuery()->whereKey($account->getKey())
                ->where('test_phone', $account->test_phone)
                ->when($cutoff, fn ($query) => $query->where('updated_at', '<=', $cutoff))
                ->lockForUpdate()->first();
            if (! $current || ! $this->isDemo($current)) return;

            $changes = ['test_phone' => null, 'remember_token' => null, 'updated_at' => now()];
            if ($current instanceof Candidate) {
                $changes += [
                    'profile_status' => self::RETIRED, 'deleted_at' => now(), 'email' => null,
                    'alternate_mobile' => null, 'aadhaar_number' => null, 'password' => null,
                ];
            } else {
                $public = app(PublicAccount::class);
                $roles = $public->roles($current)->pluck('roles.key');
                if ($public->isBackendMember($current) || $roles->isEmpty()
                    || $roles->diff(PublicAccount::USER_ROLES)->isNotEmpty()) return;

                $changes += [
                    'status' => self::RETIRED, 'email' => 'retired-'.Str::uuid().'@example.invalid',
                    'password' => bcrypt(Str::random(48)),
                ];
                $this->closePrivateWorkspaces($current);
            }

            DB::table($current->getTable())->where('id', $current->id)->update($changes);
        });
    }

    private function closePrivateWorkspaces(User $user): void
    {
        $memberships = DB::table('organization_memberships')->where('user_id', $user->id);
        foreach ((clone $memberships)->where('membership_role', 'owner')->get() as $membership) {
            foreach (['employer_id' => 'employers', 'training_center_id' => 'training_centers'] as $field => $table) {
                $id = $membership->$field;
                if (! $id || DB::table('organization_memberships')->where($field, $id)
                    ->where('user_id', '!=', $user->id)->exists()) continue;

                $contacts = $table === 'employers'
                    ? ['gstin' => null, 'email' => null, 'phone' => null, 'contact_phone' => null]
                    : ['spoc_email' => null, 'spoc_phone' => null];
                DB::table($table)->where('id', $id)->whereNull('deleted_at')
                    ->update($contacts + ['deleted_at' => now(), 'status' => 'inactive', 'updated_at' => now()]);
            }
        }
        $memberships->update(['status' => 'inactive', 'updated_at' => now()]);
    }
}
