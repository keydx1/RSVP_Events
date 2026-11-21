<?php

use App\Http\Controllers\Api\Guest\AttendanceController;
use App\Http\Controllers\Api\Guest\GuestInvitationsController;
use App\Http\Controllers\Api\Guest\InvitationController;
use Illuminate\Support\Facades\Route;

/*
| Public, token-based guest endpoints (G1–G7). No auth, throttled, opaque tokens.
*/
// The `guest` limiter is keyed per invitation token (see AppServiceProvider),
// so a venue full of guests on one IP cannot hit a shared 429.
Route::middleware('throttle:guest')->group(function () {
    // G1
    Route::get('invitations/{token}', [InvitationController::class, 'show']);
    // G2
    Route::post('invitations/{token}/rsvp', [InvitationController::class, 'submitRsvp']);
    // G3
    Route::get('invitations/{token}/rsvp', [InvitationController::class, 'showRsvp']);
    // G4
    Route::put('invitations/{token}/rsvp', [InvitationController::class, 'updateRsvp']);
    Route::delete('invitations/{token}/rsvp', [InvitationController::class, 'cancelRsvp']);
    // G5
    Route::get('invitations/{token}/ticket', [InvitationController::class, 'ticket']);
    Route::get('invitations/{token}/ticket.pdf', [InvitationController::class, 'ticketPdf']);
    // G6
    Route::get('invitations/{token}/calendar.ics', [InvitationController::class, 'calendar']);
    // G7
    Route::post('invitations/{token}/feedback', [InvitationController::class, 'feedback']);
    // G6 public event page
    Route::get('events/{slug}/public', [InvitationController::class, 'publicEvent']);
    // Attendance confirmation from either generated link (no account needed).
    Route::post('invitations/{token}/attendance', [AttendanceController::class, 'store']);
    Route::post('events/{slug}/public/attendance', [AttendanceController::class, 'storePublic']);
});

// Guest account — the signed-in guest's own invitations (same sidebar).
Route::middleware(['auth:sanctum', 'permission:guest.invitations.view'])->group(function () {
    Route::get('guest/invitations', [GuestInvitationsController::class, 'index']);
});
