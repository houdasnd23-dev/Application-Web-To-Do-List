<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\User;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ProjectController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Project::with('creator:id,name')->withCount(['tasks', 'members']);

        // admin : tous les projets (écran 11) ; sinon projets créés ou dont on est membre
        if ($user->role?->name !== 'admin') {
            $query->where(function ($q) use ($user) {
                $q->where('created_by', $user->id)
                  ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id));
            });
        }

        return response()->json($query->latest()->get());
    }

    public function show(Project $project): JsonResponse
    {
        Gate::authorize('view', $project);

        return response()->json(
            $project->load(['creator:id,name', 'members:id,name,email', 'columns.tasks.assignee:id,name'])
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'        => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ] + $this->dateRules($request));

        $project = DB::transaction(function () use ($data, $request) {
            $project = Project::create($data + ['created_by' => $request->user()->id]);

            // le créateur devient membre
            $project->members()->attach($request->user()->id);

            // colonnes par défaut
            foreach (['À faire', 'En cours', 'Terminé'] as $i => $name) {
                $project->columns()->create([
                    'name'     => $name,
                    'position' => $i,
                    'status'   => ['a_faire', 'en_cours', 'termine'][$i],
                ]);
            }

            return $project;
        });

        return response()->json($project->load('columns', 'members:id,name,email'), 201);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('update', $project);

        $data = $request->validate([
            'name'        => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ] + $this->dateRules($request));

        // fin envoyée seule : on la compare au début déjà enregistré
        if (! empty($data['end_date']) && ! $request->filled('start_date') && $project->start_date
            && Carbon::parse($data['end_date'])->lt($project->start_date)) {
            throw ValidationException::withMessages([
                'end_date' => 'La date de fin doit être postérieure ou égale à la date de début.',
            ]);
        }

        $project->update($data);

        return response()->json($project);
    }

    public function destroy(Project $project): JsonResponse
    {
        Gate::authorize('delete', $project);

        $project->delete();

        return response()->json(['message' => 'Projet supprimé.']);
    }

    /** Ajout d'un membre par e-mail. */
    public function addMember(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('manage', $project);

        $data = $request->validate(['email' => ['required', 'email', 'exists:users,email']]);
        $user = User::where('email', $data['email'])->firstOrFail();

        if ($project->hasMember($user)) {
            return response()->json(['message' => 'Cet utilisateur est déjà membre.'], 422);
        }

        $project->members()->attach($user->id);

        $this->notifications->send(
            $user->id,
            NotificationService::PROJECT_ADDED,
            "Vous avez été ajouté au projet « {$project->name} ».",
            ['project_id' => $project->id]
        );

        return response()->json($project->members()->get(['users.id', 'users.name', 'users.email']), 201);
    }

    public function removeMember(Project $project, User $user): JsonResponse
    {
        Gate::authorize('manage', $project);

        if ($project->created_by === $user->id) {
            return response()->json(['message' => 'Le créateur du projet ne peut pas être retiré.'], 422);
        }

        $project->members()->detach($user->id);

        return response()->json(['message' => 'Membre retiré.']);
    }

    /** Dates optionnelles ; la fin ne peut pas précéder le début (422). */
    private function dateRules(Request $request): array
    {
        $rules = [
            'start_date' => ['nullable', 'date'],
            'end_date'   => ['nullable', 'date'],
        ];

        if ($request->filled('start_date')) {
            $rules['end_date'][] = 'after_or_equal:start_date';
        }

        return $rules;
    }
}
