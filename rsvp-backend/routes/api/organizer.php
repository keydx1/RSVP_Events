<?php

use App\Http\Controllers\Api\Organizer\AnnouncementController;
use App\Http\Controllers\Api\Organizer\AttendanceResponseController;
use App\Http\Controllers\Api\Organizer\CheckInController;
use App\Http\Controllers\Api\Organizer\DashboardController;
use App\Http\Controllers\Api\Organizer\EventController;
use App\Http\Controllers\Api\Organizer\EventReportController;
use App\Http\Controllers\Api\Organizer\GuestController;
use App\Http\Controllers\Api\Organizer\GuestImportController;
use App\Http\Controllers\Api\Organizer\InvitationController;
use App\Http\Controllers\Api\Organizer\RsvpTrackingController;
use App\Http\Controllers\Api\Organizer\SeatingController;
use App\Http\Controllers\Api\Organizer\SubscriptionController;
use App\Http\Controllers\Api\Organizer\TemplateController;
use App\Http\Controllers\Api\Organizer\ThemeController;
use Illuminate\Support\Facades\Route;

/*
| Subscription + renewal are session-only: an expired organizer is downgraded
| to guest, so the role gate would lock them out of the renewal page itself.
*/
Route::middleware('auth:sanctum')->prefix('organizer')->group(function () {
    Route::get('subscription', [SubscriptionController::class, 'show']);
    Route::post('subscription/renew', [SubscriptionController::class, 'renew']);
});

/*
| `role:organizer,admin` opens the workspace, `organizer.subscription` blocks
| an ended paid month, and each feature is gated by a permission so an admin
| can take a capability away from the organizer role without changing code.
*/
Route::middleware(['auth:sanctum', 'role:organizer,admin', 'organizer.subscription'])->prefix('organizer')->group(function () {
    // A12 — active admin broadcasts for the header bell. No permission on
    // purpose: every organizer should be able to read platform notices.
    Route::get('announcements', [AnnouncementController::class, 'index']);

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
        // Must stay before any `templates/{...}` route, if one is ever added.
        Route::post('templates/photo', [TemplateController::class, 'uploadPhoto']);
        Route::match(['put', 'patch'], 'templates/{template}', [TemplateController::class, 'update']);
        Route::delete('templates/{template}', [TemplateController::class, 'destroy']);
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
            // O4 — banner customisation (image + copy + styling in one write).
            Route::post('events/{event}/banner', [EventController::class, 'updateBanner']);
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

            // Plus-one companion management for a guest's party.
            Route::post('events/{event}/guests/{guest}/companions', [GuestController::class, 'storeCompanion']);
            Route::match(['put', 'patch'], 'events/{event}/companions/{companion}', [GuestController::class, 'updateCompanion']);
            Route::delete('events/{event}/companions/{companion}', [GuestController::class, 'destroyCompanion']);

            // Seating arrangements — part of guest management, so it uses the
            // same permission instead of adding a new one to every role.
            Route::get('events/{event}/seating', [SeatingController::class, 'index']);
            Route::post('events/{event}/seating/tables', [SeatingController::class, 'storeTable']);
            Route::match(['put', 'patch'], 'events/{event}/seating/tables/{seatingTable}', [SeatingController::class, 'updateTable']);
            Route::delete('events/{event}/seating/tables/{seatingTable}', [SeatingController::class, 'destroyTable']);
            Route::post('events/{event}/seating/assignments', [SeatingController::class, 'assign']);
            Route::delete('events/{event}/seating/assignments/{guest}', [SeatingController::class, 'unassign']);
            Route::post('events/{event}/seating/auto-assign', [SeatingController::class, 'autoAssign']);
            Route::get('events/{event}/seating/export', [SeatingController::class, 'export']);
        });

        // O9
        Route::post('events/{event}/invitations/send', [InvitationController::class, 'send'])
            ->middleware('permission:organizer.invitations.send');
        Route::post('events/{event}/invitations/share', [InvitationController::class, 'share'])
            ->middleware('permission:organizer.invitations.send');

        // O10
        Route::middleware('permission:organizer.rsvps.manage')->group(function () {
            Route::get('events/{event}/rsvps', [RsvpTrackingController::class, 'index']);
            Route::get('events/{event}/rsvps/summary', [RsvpTrackingController::class, 'summary']);
            Route::get('events/{event}/rsvps/no-response', [RsvpTrackingController::class, 'noResponse']);
            Route::patch('events/{event}/rsvps/{rsvp}', [RsvpTrackingController::class, 'update']);
            Route::post('events/{event}/rsvps/remind', [RsvpTrackingController::class, 'remind']);

            // Attendance confirmations collected from the shared links. They
            // sit with RSVP management so no new permission is needed.
            Route::get('events/{event}/attendance', [AttendanceResponseController::class, 'index']);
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
