<?php

namespace App\Http\Controllers;

use App\Models\Column;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ColumnController extends Controller
{
    public function store(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('manage', $project);

        $data = $request->validate(['name' => ['required', 'string', 'max:255']]);

        $column = $project->columns()->create([
            'name'     => $data['name'],
            'position' => ($project->columns()->max('position') ?? -1) + 1,
        ]);

        return response()->json($column, 201);
    }

    public function update(Request $request, Column $column): JsonResponse
    {
        Gate::authorize('manage', $column->project);

        $data = $request->validate([
            'name'     => ['sometimes', 'required', 'string', 'max:255'],
            'position' => ['sometimes', 'integer', 'min:0'],
        ]);

        $column->update($data);

        return response()->json($column);
    }

    public function destroy(Column $column): JsonResponse
    {
        Gate::authorize('manage', $column->project);

        if ($column->tasks()->exists()) {
            return response()->json(['message' => 'Déplacez ou supprimez les tâches avant de supprimer la colonne.'], 422);
        }

        $column->delete();

        return response()->json(['message' => 'Colonne supprimée.']);
    }
}
