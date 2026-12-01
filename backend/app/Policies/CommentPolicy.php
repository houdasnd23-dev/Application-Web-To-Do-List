<?php

namespace App\Policies;

use App\Models\Comment;
use App\Models\User;

class CommentPolicy
{
    use Concerns;

    /** Supprimer : admin = tous ; sinon ses propres commentaires. */
    public function delete(User $user, Comment $comment): bool
    {
        return $this->isAdmin($user) || $comment->user_id === $user->id;
    }
}
