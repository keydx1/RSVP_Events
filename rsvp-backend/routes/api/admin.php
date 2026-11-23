<?php

use App\Http\Controllers\Api\Admin\AnnouncementController;
use App\Http\Controllers\Api\Admin\AuditLogController;
use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\EventController;
use App\Http\Controllers\Api\Admin\OrganizerApplicationController;
use App\Http\Controllers\Api\Admin\ReportController;
use App\Http\Controllers\Api\Admin\RoleController;
use App\Http\Controllers\Api\Admin\SettingController;
use App\Http\Controllers\Api\Admin\TemplateController;
use App\Http\Controllers\Api\Admin\ThemeController;
use App\Http\Controllers\Api\Admin\UserController;
use Illuminate\Support\Facades\Route;

/*
| The `role:admin` gate decides who may enter the admin workspace; the
| `permission:` gate decides which screens inside it they may use. Both are
| enforced server-side, so hiding a nav item is never the only defence.
*/
Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    // A2
    Route::get('dashboard/stats', [DashboardController::class, 'stats'])
        ->middleware('permission:dashboard.view');

    // A3, A4
    Route::get('users', [UserController::class, 'index'])->middleware('permission:users.view');
    Route::get('users/{user}', [UserController::class, 'show'])->middleware('permission:users.view');
    Route::middleware('permission:users.manage')->group(function () {
        Route::post('users', [UserController::class, 'store']);
        Route::match(['put', 'patch'], 'users/{user}', [UserController::class, 'update']);
        Route::patch('users/{user}/role', [UserController::class, 'updateRole']);
        Route::delete('users/{user}', [UserController::class, 'destroy']);
    });

    // Roles & permissions
    Route::get('roles', [RoleController::class, 'index'])->middleware('permission:roles.view');
    Route::put('roles/{role}/permissions', [RoleController::class, 'updatePermissions'])
        ->middleware('permission:roles.manage');

    // A5
    Route::get('events', [EventController::class, 'index'])->middleware('permission:events.view');
    Route::get('events/{event}', [EventController::class, 'show'])
        ->withTrashed()->middleware('permission:events.view');
    Route::patch('events/{event}/cancel', [EventController::class, 'cancel'])
        ->middleware('permission:events.manage');

    // A6
    Route::apiResource('categories', CategoryController::class)
        ->middleware('permission:categories.manage');

    // A7
    Route::apiResource('themes', ThemeController::class)
        ->middleware('permission:themes.manage');

    // A8
    Route::apiResource('templates', TemplateController::class)
        ->middleware('permission:templates.manage');

    // A9
    Route::get('reports/overview', [ReportController::class, 'overview'])
        ->middleware('permission:reports.view');

    // A10
    Route::get('audit-logs', [AuditLogController::class, 'index'])
        ->middleware('permission:audit.view');

    // A11
    Route::get('settings', [SettingController::class, 'index'])
        ->middleware('permission:settings.manage');
    Route::put('settings', [SettingController::class, 'update'])
        ->middleware('permission:settings.manage');


    // Organizer applications & GCash payment review.
    Route::middleware('permission:organizer.applications.manage')->group(function () {
        Route::get('organizer-applications', [OrganizerApplicationController::class, 'index']);
        Route::get('organizer-applications/{application}/proof', [OrganizerApplicationController::class, 'proof']);
        Route::get('organizer-applications/{application}/valid-id', [OrganizerApplicationController::class, 'validId']);
        Route::patch('organizer-applications/{application}/approve', [OrganizerApplicationController::class, 'approve']);
        Route::patch('organizer-applications/{application}/reject', [OrganizerApplicationController::class, 'reject']);
        Route::patch('organizer-applications/{application}/release-reference', [OrganizerApplicationController::class, 'releaseReference']);
        Route::delete('organizer-applications/{application}', [OrganizerApplicationController::class, 'destroy']);
    });

    // A12
    Route::get('announcements', [AnnouncementController::class, 'index'])
        ->middleware('permission:announcements.manage');
    Route::post('announcements', [AnnouncementController::class, 'store'])
        ->middleware('permission:announcements.manage');
    Route::get('announcements/{announcement}', [AnnouncementController::class, 'show'])
        ->middleware('permission:announcements.manage');
    Route::delete('announcements/{announcement}', [AnnouncementController::class, 'destroy'])
        ->middleware('permission:announcements.manage');
});
