<?php

namespace App\Http\Controllers;

use App\Models\Column;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class TaskController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function store(Request $request, Column $column): JsonResponse
    {
        $project = $column->project;
        Gate::authorize('manage', $project);

        $data = $request->validate([
            'title'       => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority'    => ['nullable', 'in:basse,moyenne,haute'],
            'due_date'    => ['nullable', 'date'],
            'assigned_to' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $data['priority'] ??= 'moyenne';

        $assignee = null;
        if (! empty($data['assigned_to'])) {
            $assignee = User::findOrFail($data['assigned_to']);
            if (! $project->hasMember($assignee)) {
                return response()->json(['message' => "L'utilisateur assigné n'est pas membre du projet."], 422);
            }
        }

        $task = Task::create($data + [
            'project_id' => $project->id,
            'column_id'  => $column->id,
            'status'     => $column->status,
            'position'   => ($column->tasks()->max('position') ?? -1) + 1,
            'created_by' => $request->user()->id,
        ]);

        if ($assignee) {
            $this->notifyAssigned($task, $assignee->id, $request->user()->id);
        }

        $this->notifyNewTask($task, $project, $request->user()->id, $assignee?->id);

        return response()->json($task->load('assignee:id,name'), 201);
    }

    public function show(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        return response()->json(
            $task->load(['assignee:id,name', 'creator:id,name', 'column:id,name', 'comments.user:id,name'])
        );
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('update', $task);

        $data = $request->validate([
            'title'       => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority'    => ['sometimes', 'in:basse,moyenne,haute'],
            'due_date'    => ['nullable', 'date'],
        ]);

        $task->update($data); // l'assignation passe uniquement par /assign

        return response()->json($task);
    }

    public function destroy(Task $task): JsonResponse
    {
        Gate::authorize('delete', $task);

        $task->delete();

        return response()->json(['message' => 'Tâche supprimée.']);
    }

    public function move(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('move', $task);

        $data = $request->validate([
            'column_id' => ['required', 'integer', 'exists:columns,id'],
            'position'  => ['nullable', 'integer', 'min:0'],
        ]);

        $target = Column::findOrFail($data['column_id']);
        if ($target->project_id !== $task->project_id) {
            return response()->json(['message' => 'La colonne cible appartient à un autre projet.'], 422);
        }

        $oldColumn = $task->column;

        $task->update([
            'column_id' => $target->id,
            'status'    => $target->status,
            'position'  => $data['position'] ?? (($target->tasks()->max('position') ?? -1) + 1),
        ]);

        if ($oldColumn->id !== $target->id) {
            $this->notifyStatusChange($task, $oldColumn->name, $target->name, $request->user()->id);
        }

        return response()->json($task);
    }

    public function assign(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('assign', $task);

        $data = $request->validate(['assigned_to' => ['nullable', 'integer', 'exists:users,id']]);

        if (! empty($data['assigned_to'])) {
            $assignee = User::findOrFail($data['assigned_to']);
            if (! $task->project->hasMember($assignee)) {
                return response()->json(['message' => "L'utilisateur n'est pas membre du projet."], 422);
            }
        }

        $task->update(['assigned_to' => $data['assigned_to'] ?? null]);

        if ($task->assigned_to) {
            $this->notifyAssigned($task, $task->assigned_to, $request->user()->id);
        }

        return response()->json($task->load('assignee:id,name'));
    }

    /** Tâches assignées à l'utilisateur connecté (relation assignedTasks() de Dev A). */
    public function myTasks(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()->assignedTasks()
                ->with(['project:id,name', 'column:id,name'])
                ->orderBy('due_date')
                ->get()
        );
    }

    private function notifyAssigned(Task $task, int $assigneeId, int $actorId): void
    {
        if ($assigneeId === $actorId) {
            return; // pas de notification à soi-même
        }

        $this->notifications->send(
            $assigneeId,
            NotificationService::TASK_ASSIGNED,
            "La tâche « {$task->title} » vous a été assignée.",
            ['task_id' => $task->id, 'project_id' => $task->project_id]
        );
    }

    /** Nouvelle tâche : tous les membres du projet, sauf l'auteur et l'assigné (déjà prévenu). */
    private function notifyNewTask(Task $task, Project $project, int $actorId, ?int $assigneeId): void
    {
        $recipients = $project->members()->pluck('users.id')
            ->map(fn ($id) => (int) $id)
            ->reject(fn ($id) => $id === $actorId || $id === $assigneeId);

        foreach ($recipients as $userId) {
            $this->notifications->send(
                $userId,
                NotificationService::TASK_CREATED,
                "Nouvelle tâche « {$task->title} » dans le projet « {$project->name} ».",
                ['task_id' => $task->id, 'project_id' => $project->id]
            );
        }
    }

    /** Changement de colonne : chef du projet, créateur et assigné, sauf celui qui a déplacé. */
    private function notifyStatusChange(Task $task, string $from, string $to, int $actorId): void
    {
        $recipients = collect([$task->project->created_by, $task->created_by, $task->assigned_to])
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->reject(fn ($id) => $id === $actorId);

        foreach ($recipients as $userId) {
            $this->notifications->send(
                $userId,
                NotificationService::TASK_STATUS,
                "La tâche « {$task->title} » est passée de « {$from} » à « {$to} ».",
                ['task_id' => $task->id, 'project_id' => $task->project_id, 'from' => $from, 'to' => $to]
            );
        }
    }
}