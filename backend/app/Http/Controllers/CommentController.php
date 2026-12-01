<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Task;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CommentController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        return response()->json($task->comments()->with('user:id,name')->get());
    }

    public function store(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('view', $task); // quiconque voit le projet peut commenter

        $data = $request->validate(['content' => ['required', 'string', 'max:2000']]);

        $comment = $task->comments()->create([
            'user_id' => $request->user()->id,
            'content' => $data['content'],
        ]);

        if ($task->assigned_to && $task->assigned_to !== $request->user()->id) {
            $this->notifications->send(
                $task->assigned_to,
                NotificationService::COMMENT_ADDED,
                "Nouveau commentaire sur « {$task->title} ».",
                ['task_id' => $task->id, 'comment_id' => $comment->id]
            );
        }

        return response()->json($comment->load('user:id,name'), 201);
    }

    public function destroy(Comment $comment): JsonResponse
    {
        Gate::authorize('delete', $comment);

        $comment->delete();

        return response()->json(['message' => 'Commentaire supprimé.']);
    }
}
