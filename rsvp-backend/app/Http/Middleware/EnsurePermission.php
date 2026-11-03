<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Permission gate — `->middleware(['auth:sanctum', 'permission:users.manage'])`.
 *
 * Roles decide which workspace a user belongs to; permissions decide what they
 * may do inside it. A user passes when they hold at least one listed permission.
 */
class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user('sanctum');

        if (! $user) {
            return ApiResponse::error('Unauthenticated.', 401);
        }

        if (! $user->isActive()) {
            return ApiResponse::error('Your account has been suspended.', 403);
        }

        if (! $user->hasPermission(...$permissions)) {
            return ApiResponse::error('You do not have permission to perform this action.', 403);
        }

        return $next($request);
    }
}
