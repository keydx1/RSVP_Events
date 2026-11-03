<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\EventStatus;
use App\Enums\RsvpStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\Ticket;
use App\Support\ApiResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /** GET /api/organizer/dashboard — O1 */
    public function index(Request $request)
    {
        $userId = $request->user('sanctum')->id;
        $eventIds = Event::where('organizer_id', $userId)->pluck('id');

        $upcoming = Event::with('category')
            ->where('organizer_id', $userId)
            ->where('status', EventStatus::PUBLISHED->value)
            ->where('starts_at', '>=', now())
            ->orderBy('starts_at')
            ->limit(5)
            ->get();

        return ApiResponse::data([
            'totals' => [
                'events' => $eventIds->count(),
                'published' => Event::where('organizer_id', $userId)->where('status', EventStatus::PUBLISHED->value)->count(),
                'drafts' => Event::where('organizer_id', $userId)->where('status', EventStatus::DRAFT->value)->count(),
                'guests' => Guest::whereIn('event_id', $eventIds)->count(),
                'rsvps' => Rsvp::whereIn('event_id', $eventIds)->count(),
                'confirmed' => Rsvp::whereIn('event_id', $eventIds)->where('status', RsvpStatus::CONFIRMED->value)->sum('guest_count'),
                'declined' => Rsvp::whereIn('event_id', $eventIds)->where('status', RsvpStatus::DECLINED->value)->count(),
                'pending' => Rsvp::whereIn('event_id', $eventIds)->where('status', RsvpStatus::PENDING->value)->count(),
                'tickets' => Ticket::whereIn('event_id', $eventIds)->count(),
                'checked_in' => CheckIn::whereIn('event_id', $eventIds)->where('result', 'success')->count(),
            ],
            'upcoming_events' => EventResource::collection($upcoming)->resolve(),
            'rsvp_trend' => Rsvp::whereIn('event_id', $eventIds)
                ->selectRaw('date(created_at) as day, count(*) as total')
                ->groupBy('day')->orderBy('day')->limit(30)
                ->pluck('total', 'day')->all(),
            'response_rate' => $this->rate(
                Rsvp::whereIn('event_id', $eventIds)->count(),
                Guest::whereIn('event_id', $eventIds)->count()
            ),
        ]);
    }

    private function rate(int $part, int $whole): float
    {
        return $whole > 0 ? round(($part / $whole) * 100, 1) : 0.0;
    }
}
