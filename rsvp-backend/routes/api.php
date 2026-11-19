<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\MediaController;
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
Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1,reset');

// Uploaded invitation photos. Public like the invitation itself: an <img> tag
// cannot carry a bearer token, and the files are already shown to every guest.
Route::get('/media/{path}', MediaController::class)
    ->where('path', '.*')
    ->middleware('throttle:120,1,media');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

require __DIR__.'/api/admin.php';
require __DIR__.'/api/organizer.php';
require __DIR__.'/api/guest.php';
