<?php

use App\Http\Controllers\Api\Organizer\CheckInController;
use App\Http\Controllers\Api\Organizer\DashboardController;
use App\Http\Controllers\Api\Organizer\EventController;
use App\Http\Controllers\Api\Organizer\EventReportController;
use App\Http\Controllers\Api\Organizer\GuestController;
use App\Http\Controllers\Api\Organizer\GuestImportController;
use App\Http\Controllers\Api\Organizer\InvitationController;
use App\Http\Controllers\Api\Organizer\RsvpTrackingController;
use App\Http\Controllers\Api\Organizer\TemplateController;
use App\Http\Controllers\Api\Organizer\ThemeController;
use Illuminate\Support\Facades\Route;

/*
| `role:organizer,admin` opens the workspace; each feature inside it is gated
| by a permission so an admin can take a capability (say check-in) away from
| the organizer role without changing any code.
*/
Route::middleware(['auth:sanctum', 'role:organizer,admin'])->prefix('organizer')->group(function () {
    // O1
    Route::get('dashboard', [DashboardController::class, 'index'])
        ->middleware('permission:organizer.dashboard.view');

    // O2, O3
    Route::get('events', [EventController::class, 'index'])
        ->middleware('permission:organizer.events.view');
    Route::post('events', [EventController::class, 'store'])
        ->middleware('permission:organizer.events.manage');

    // O4, O5, O6 (organizer-scoped libraries)
    Route::middleware('permission:organizer.library.manage')->group(function () {
        Route::get('themes', [ThemeController::class, 'index']);
        Route::post('themes', [ThemeController::class, 'store']);
        Route::get('templates', [TemplateController::class, 'index']);
        Route::post('templates', [TemplateController::class, 'store']);
    });

    // Everything below is scoped to one event and ownership-checked.
    Route::middleware('event.owner')->group(function () {
        Route::get('events/{event}', [EventController::class, 'show'])
            ->middleware('permission:organizer.events.view');

        Route::middleware('permission:organizer.events.manage')->group(function () {
            Route::match(['put', 'patch'], 'events/{event}', [EventController::class, 'update']);
            Route::delete('events/{event}', [EventController::class, 'destroy']);
            Route::post('events/{event}/publish', [EventController::class, 'publish']);
            Route::post('events/{event}/duplicate', [EventController::class, 'duplicate']);
        });

        // O7, O8
        Route::middleware('permission:organizer.guests.manage')->group(function () {
            Route::get('events/{event}/guests', [GuestController::class, 'index']);
            Route::post('events/{event}/guests', [GuestController::class, 'store']);
            Route::match(['put', 'patch'], 'events/{event}/guests/{guest}', [GuestController::class, 'update']);
            Route::delete('events/{event}/guests/{guest}', [GuestController::class, 'destroy']);
            Route::get('events/{event}/guests/export', [GuestController::class, 'export']);
            Route::post('events/{event}/guests/import', [GuestImportController::class, 'import']);
            Route::get('events/{event}/guests/import/{batch}/status', [GuestImportController::class, 'status']);
        });

        // O9
        Route::post('events/{event}/invitations/send', [InvitationController::class, 'send'])
            ->middleware('permission:organizer.invitations.send');
        Route::post('events/{event}/invitations/share', [InvitationController::class, 'share'])
            ->middleware('permission:organizer.invitations.send');

        // O10
        Route::middleware('permission:organizer.rsvps.manage')->group(function () {
            Route::get('events/{event}/rsvps', [RsvpTrackingController::class, 'index']);
            Route::patch('events/{event}/rsvps/{rsvp}', [RsvpTrackingController::class, 'update']);
            Route::post('events/{event}/rsvps/remind', [RsvpTrackingController::class, 'remind']);
        });

        // O11
        Route::middleware('permission:organizer.checkin.manage')->group(function () {
            Route::get('events/{event}/check-in', [CheckInController::class, 'index']);
            Route::post('events/{event}/check-in', [CheckInController::class, 'store']);
            Route::delete('events/{event}/check-in/{checkIn}', [CheckInController::class, 'destroy']);
        });

        // O12
        Route::middleware('permission:organizer.reports.view')->group(function () {
            Route::get('events/{event}/reports', [EventReportController::class, 'index']);
            Route::get('events/{event}/reports/export', [EventReportController::class, 'export']);
        });
        Route::get('events/{event}/feedback', [EventReportController::class, 'feedback'])
            ->middleware('permission:organizer.feedback.view');
    });
});
