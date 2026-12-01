<?php

namespace App\Policies;

use App\Models\User;

/**
 * Helpers de rôle partagés par les Policies.
 * Dépend de Dev A (vérifié) : User::role() (belongsTo Role) et roles.name = admin | chef | membre.
 */
trait Concerns
{
    protected function roleName(User $user): ?string
    {
        return $user->role?->name;
    }

    protected function isAdmin(User $user): bool
    {
        return $this->roleName($user) === 'admin';
    }

    protected function isChef(User $user): bool
    {
        return $this->roleName($user) === 'chef';
    }
}
