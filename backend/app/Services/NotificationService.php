<?php

namespace App\Services;

use App\Models\Notification; // modèle de Dev A

class NotificationService
{
    public const TASK_ASSIGNED   = 'task_assigned';
    public const PROJECT_ADDED   = 'project_added';
    public const COMMENT_ADDED   = 'comment_added';
    public const TASK_CREATED    = 'task_created';
    public const TASK_STATUS     = 'task_status_changed';

    /**
     * Contrat convenu avec Dev A :
     * send(int $userId, string $type, string $message, array $data = []): Notification
     */
    public function send(int $userId, string $type, string $message, array $data = []): Notification
    {
        return Notification::create([
            'user_id' => $userId,
            'type'    => $type,
            'message' => $message,
            'data'    => $data ?: null, // colonne JSON nullable (cast array dans Notification.php)
        ]);
    }
}
