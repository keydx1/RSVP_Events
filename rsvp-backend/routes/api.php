<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\OrganizerRegistrationController;
use App\Http\Controllers\Api\PaymentWebhookController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public + auth routes (§5.3)
|--------------------------------------------------------------------------
*/

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'app' => config('app.name'),
        'laravel' => app()->version(),
        'php' => PHP_VERSION,
        'database' => [
            'connection' => config('database.default'),
            'name' => config('database.connections.mysql.database'),
            'connected' => (bool) DB::select('SELECT 1'),
        ],
        'time' => now()->toIso8601String(),
    ]);
});

// Each route owns its bucket (the third throttle argument is the key prefix), so
// hammering one endpoint can never lock a user out of another.
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1,register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle.login');
Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1,forgot');
Route::post('/verify-reset-code', [AuthController::class, 'verifyResetCode'])->middleware('throttle:10,1,reset-verify');
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1,reset');

// Uploaded invitation photos. Public like the invitation itself: an <img> tag
// cannot carry a bearer token, and the files are already shown to every guest.
Route::get('/media/{path}', MediaController::class)
    ->where('path', '.*')
    // Invitation photos are loaded by every guest; a packed venue can share a
    // single IP, so the bucket is sized for a full event rather than one person.
    ->middleware('throttle:2400,1,media');


/*
| Organizer registration — public because the account does not exist yet.
| Every route learns the application from its opaque 64-character token, and
| the organizer role is only granted later by the activation service.
*/
Route::middleware('throttle:12,1,organizer-register')->group(function () {
    Route::post('organizer-applications', [OrganizerRegistrationController::class, 'store']);
    Route::get('organizer-applications/{token}/status', [OrganizerRegistrationController::class, 'status']);
    Route::post('organizer-applications/{token}/proof', [OrganizerRegistrationController::class, 'uploadProof']);
    Route::post('organizer-applications/{token}/checkout', [OrganizerRegistrationController::class, 'checkout']);
});

// PayMongo webhook — stateless, no session; the signature is the credential.
Route::post('webhooks/paymongo', PaymentWebhookController::class)
    ->middleware('throttle:120,1,paymongo-webhook');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // A signed-in guest applies with the account they already have.
    Route::post('organizer-applications/mine', [OrganizerRegistrationController::class, 'storeForUser'])
        ->middleware('throttle:12,1,organizer-register');

    // Fallback for the pending page after a browser refresh clears its token.
    Route::get('organizer-applications/status', [OrganizerRegistrationController::class, 'myStatus']);
});

require __DIR__.'/api/admin.php';
require __DIR__.'/api/organizer.php';
require __DIR__.'/api/guest.php';
