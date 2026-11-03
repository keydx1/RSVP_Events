<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Role gate — `->middleware(['auth:sanctum', 'role:admin'])` (§5.2).
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user('sanctum');

        if (! $user) {
            return ApiResponse::error('Unauthenticated.', 401);
        }

        if (! $user->isActive()) {
            return ApiResponse::error('Your account has been suspended.', 403);
        }

        if (! $user->hasRole(...$roles)) {
            return ApiResponse::error('You are not allowed to perform this action.', 403);
        }

        return $next($request);
    }
}
