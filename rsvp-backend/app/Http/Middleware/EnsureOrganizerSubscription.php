<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks organizer routes when the paid month has ended. Admins always pass.
 * Users with no organiser_until (seeded or manually created organizers) are
 * not subscription-managed and are left alone.
 */
class EnsureOrganizerSubscription
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user('sanctum');

        if (! $user || $user->isAdmin()) {
            return $next($request);
        }

        if ($user->isOrganizer() && $user->organizer_until?->isPast()) {
            return ApiResponse::error(
                'Your organizer subscription has expired. Renew it to continue.',
                403,
                ['subscription' => ['expired']],
            );
        }

        return $next($request);
    }
}
