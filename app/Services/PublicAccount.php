<?php

namespace App\Services;

use App\Models\Candidate;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;

class PublicAccount
{
    public const USER_ROLES = ['center' => 'training_partner', 'employer' => 'employer'];

    public const STAFF_ROLES = ['admin', 'superadmin', 'agent'];

    public function forCode(string $role, string $channel, string $contact, ?bool $testMode = null): Candidate|User|null
    {
        if ($testMode !== null) {
            if ($channel !== 'whatsapp' || ! app(AuthVerification::class)->validTestMode($contact, $testMode)) return null;
            $contact = app(PhoneLoginAccount::class)->latestTestAccountPhone($contact, $role);
            if (! $contact) return null;
        }
        $query = $role === 'candidate' ? Candidate::query() : User::query();
        $phoneField = $role === 'candidate' ? 'whatsapp' : 'phone';
        $account = $channel === 'email' ? $this->byEmail($query, $contact) : $this->single($query->where($phoneField, $contact));

        if ($account instanceof Candidate) {
            return $account->profile_status === 'active' ? $account : null;
        }
        if (! $account || $account->status !== 'active' || $this->isBackendMember($account)) {
            return null;
        }

        $roles = $this->roles($account)->pluck('roles.key');
        if ($roles->intersect(self::STAFF_ROLES)->isNotEmpty() || ! $roles->contains(self::USER_ROLES[$role])) {
            return null;
        }

        return $role !== 'employer' || $this->hasEmployerWorkspace($account) ? $account : null;
    }

    public function byEmail(Builder $query, string $email): Candidate|User|null
    {
        return $this->single($query->whereRaw('LOWER(email) = ?', [$email]));
    }

    public function roles(User $user): QueryBuilder
    {
        return DB::table('user_roles')->join('roles', 'roles.id', '=', 'user_roles.role_id')->where('user_roles.user_id', $user->id);
    }

    public function isBackendMember(User $user): bool
    {
        return DB::table('backend_members')->where('user_id', $user->id)->exists();
    }

    public function hasEmployerWorkspace(User $user): bool
    {
        return DB::table('organization_memberships as m')->join('employers as e', 'e.id', '=', 'm.employer_id')
            ->where('m.user_id', $user->id)->where('m.status', 'active')->whereNull('e.deleted_at')->where('e.status', '!=', 'inactive')->exists();
    }

    private function single(Builder $query): Candidate|User|null
    {
        $matches = $query->limit(2)->get();

        return $matches->count() === 1 ? $matches->first() : null;
    }
}
