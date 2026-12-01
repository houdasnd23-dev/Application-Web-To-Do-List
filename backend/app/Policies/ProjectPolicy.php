<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;

class ProjectPolicy
{
    use Concerns;

    /** Consulter : admin = tous ; sinon créateur ou membre. */
    public function view(User $user, Project $project): bool
    {
        return $this->isAdmin($user) || $project->hasMember($user);
    }

    /** Gérer (modifier, supprimer, membres, colonnes, tâches) : admin = tous ; chef = ses projets créés. */
    public function manage(User $user, Project $project): bool
    {
        return $this->isAdmin($user)
            || ($this->isChef($user) && $project->created_by === $user->id);
    }

    public function update(User $user, Project $project): bool
    {
        return $this->manage($user, $project);
    }

    public function delete(User $user, Project $project): bool
    {
        return $this->manage($user, $project);
    }
}
