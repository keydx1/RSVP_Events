<?php

namespace App\Http\Middleware;

use App\Models\Event;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ownership guard for every organizer sub-resource (§5.2).
 * Admins bypass ownership but are audited; organizers only touch their own events.
 */
class EnsureEventOwner
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user('sanctum');
        $event = $request->route('event');

        if (! $event instanceof Event) {
            $event = $event ? Event::find($event) : null;
        }

        if (! $event) {
            return ApiResponse::error('Event not found.', 404);
        }

        if ($user?->isAdmin()) {
            return $next($request);
        }

        if (! $user || (int) $event->organizer_id !== (int) $user->id) {
            return ApiResponse::error('You do not own this event.', 403);
        }

        return $next($request);
    }
}
