<?php

namespace App\Policies;

use App\Models\Task;
use App\Models\User;

class TaskPolicy
{
    use Concerns;

    private function manageProject(User $user, Task $task): bool
    {
        return $this->isAdmin($user)
            || ($this->isChef($user) && $task->project->created_by === $user->id);
    }

    public function view(User $user, Task $task): bool
    {
        return $this->isAdmin($user) || $task->project->hasMember($user);
    }

    /** Modifier / déplacer : admin, chef du projet, ou membre assigné. */
    public function update(User $user, Task $task): bool
    {
        return $this->manageProject($user, $task) || $task->assigned_to === $user->id;
    }

    public function move(User $user, Task $task): bool
    {
        return $this->update($user, $task);
    }

    public function delete(User $user, Task $task): bool
    {
        return $this->manageProject($user, $task);
    }

    public function assign(User $user, Task $task): bool
    {
        return $this->manageProject($user, $task);
    }
}
