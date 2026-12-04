<?php

use Illuminate\Support\Facades\Route;

// =====================================================
// ZONE DEV A : AUTH, USERS, DASHBOARD, NOTIFICATIONS
// =====================================================

Route::post('/register',
    [App\Http\Controllers\AuthController::class, 'register']);

Route::post('/login',
    [App\Http\Controllers\AuthController::class, 'login'])
    ->middleware('throttle:login');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout',
        [App\Http\Controllers\AuthController::class, 'logout']);

    Route::get('/profile',
        [App\Http\Controllers\AuthController::class, 'profile']);

    Route::put('/profile',
        [App\Http\Controllers\AuthController::class, 'updateProfile']);

    Route::get('/dashboard',
        [App\Http\Controllers\DashboardController::class, 'index']);

    Route::get('/notifications',
        [App\Http\Controllers\NotificationController::class, 'index']);

    Route::get('/notifications/unread-count',
        [App\Http\Controllers\NotificationController::class, 'unreadCount']);

    Route::patch('/notifications/read-all',
        [App\Http\Controllers\NotificationController::class, 'markAllAsRead']);

    Route::patch('/notifications/{id}/read',
        [App\Http\Controllers\NotificationController::class, 'markAsRead']);


    Route::middleware('role:admin')->group(function () {
        Route::get('/users',
            [App\Http\Controllers\UserController::class, 'index']);

        Route::put('/users/{user}/role',
            [App\Http\Controllers\UserController::class, 'updateRole']);

        Route::delete('/users/{user}',
            [App\Http\Controllers\UserController::class, 'destroy']);
    });
});

// =====================================================
// ZONE DEV B : PROJETS, COLONNES, TACHES, COMMENTAIRES
// =====================================================

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/projects',
        [App\Http\Controllers\ProjectController::class, 'index']);
    Route::get('/projects/{project}',
        [App\Http\Controllers\ProjectController::class, 'show']);
    Route::post('/projects',
        [App\Http\Controllers\ProjectController::class, 'store'])
        ->middleware('role:admin,chef');
    Route::put('/projects/{project}',
        [App\Http\Controllers\ProjectController::class, 'update'])
        ->middleware('role:admin,chef');
    Route::delete('/projects/{project}',
        [App\Http\Controllers\ProjectController::class, 'destroy'])
        ->middleware('role:admin,chef');
    Route::post('/projects/{project}/members',
        [App\Http\Controllers\ProjectController::class, 'addMember'])
        ->middleware('role:admin,chef');
    Route::delete('/projects/{project}/members/{user}',
        [App\Http\Controllers\ProjectController::class, 'removeMember'])
        ->middleware('role:admin,chef');

    Route::post('/projects/{project}/columns',
        [App\Http\Controllers\ColumnController::class, 'store'])
        ->middleware('role:admin,chef');
    Route::put('/columns/{column}',
        [App\Http\Controllers\ColumnController::class, 'update'])
        ->middleware('role:admin,chef');
    Route::delete('/columns/{column}',
        [App\Http\Controllers\ColumnController::class, 'destroy'])
        ->middleware('role:admin,chef');

    Route::post('/columns/{column}/tasks',
        [App\Http\Controllers\TaskController::class, 'store'])
        ->middleware('role:admin,chef');
    Route::get('/my-tasks',
        [App\Http\Controllers\TaskController::class, 'myTasks']);
    Route::get('/tasks/{task}',
        [App\Http\Controllers\TaskController::class, 'show']);
    Route::put('/tasks/{task}',
        [App\Http\Controllers\TaskController::class, 'update']);
    Route::delete('/tasks/{task}',
        [App\Http\Controllers\TaskController::class, 'destroy'])
        ->middleware('role:admin,chef');
    Route::patch('/tasks/{task}/move',
        [App\Http\Controllers\TaskController::class, 'move']);
    Route::patch('/tasks/{task}/assign',
        [App\Http\Controllers\TaskController::class, 'assign'])
        ->middleware('role:admin,chef');

    Route::get('/tasks/{task}/comments',
        [App\Http\Controllers\CommentController::class, 'index']);
    Route::post('/tasks/{task}/comments',
        [App\Http\Controllers\CommentController::class, 'store']);
    Route::delete('/comments/{comment}',
        [App\Http\Controllers\CommentController::class, 'destroy']);
});
