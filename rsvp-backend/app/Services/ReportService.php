<?php

namespace App\Services;

use App\Enums\EventStatus;
use App\Enums\RsvpStatus;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\Ticket;
use App\Models\User;

class ReportService
{
    /** Per-event report card (O12). */
    public function eventSummary(Event $event): array
    {
        $byStatus = Rsvp::where('event_id', $event->id)
            ->selectRaw('status, count(*) as total, coalesce(sum(guest_count),0) as seats')
            ->groupBy('status')
            ->pluck('seats', 'status')
            ->all();

        $feedback = Feedback::where('event_id', $event->id);

        return [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'status' => $event->status->value ?? $event->status,
                'capacity' => $event->capacity,
            ],
            'guests' => [
                'invited' => Guest::where('event_id', $event->id)->count(),
                'invited_sent' => Guest::where('event_id', $event->id)->whereNotNull('invited_at')->count(),
            ],
            'rsvps' => [
                'total' => Rsvp::where('event_id', $event->id)->count(),
                'confirmed' => (int) ($byStatus[RsvpStatus::CONFIRMED->value] ?? 0),
                'declined' => (int) ($byStatus[RsvpStatus::DECLINED->value] ?? 0),
                'maybe' => (int) ($byStatus[RsvpStatus::MAYBE->value] ?? 0),
                'pending' => (int) ($byStatus[RsvpStatus::PENDING->value] ?? 0),
                'expected_attendees' => (int) ($byStatus[RsvpStatus::CONFIRMED->value] ?? 0),
            ],
            'attendance' => [
                'tickets_issued' => Ticket::where('event_id', $event->id)->count(),
                'checked_in' => Ticket::where('event_id', $event->id)->whereNotNull('checked_in_at')->count(),
                'duplicate_scans' => CheckIn::where('event_id', $event->id)->where('result', 'duplicate')->count(),
            ],
            'feedback' => [
                'responses' => (clone $feedback)->count(),
                'average_rating' => round((float) (clone $feedback)->avg('rating'), 2),
                'would_recommend' => (clone $feedback)->where('would_recommend', true)->count(),
            ],
            'attendance_rate' => $this->rate(
                Ticket::where('event_id', $event->id)->whereNotNull('checked_in_at')->count(),
                (int) ($byStatus[RsvpStatus::CONFIRMED->value] ?? 0)
            ),
            'rsvp_rate' => $this->rate(
                Rsvp::where('event_id', $event->id)->count(),
                Guest::where('event_id', $event->id)->count()
            ),
        ];
    }

    /** System-wide analytics for the admin dashboard (A2/A9). */
    public function adminOverview(): array
    {
        $totalEvents = Event::count();
        $published = Event::where('status', EventStatus::PUBLISHED->value)->count();

        return [
            'totals' => [
                'users' => User::count(),
                'admins' => User::whereHas('role', fn ($q) => $q->where('name', 'admin'))->count(),
                'organizers' => User::whereHas('role', fn ($q) => $q->where('name', 'organizer'))->count(),
                'guests' => User::whereHas('role', fn ($q) => $q->where('name', 'guest'))->count(),
                'events' => $totalEvents,
                'published_events' => $published,
                'draft_events' => Event::where('status', EventStatus::DRAFT->value)->count(),
                'rsvps' => Rsvp::count(),
                'confirmed_rsvps' => Rsvp::where('status', RsvpStatus::CONFIRMED->value)->count(),
                'tickets' => Ticket::count(),
                'check_ins' => CheckIn::count(),
                'feedback' => Feedback::count(),
            ],
            'rsvp_by_status' => Rsvp::selectRaw('status, count(*) as total')
                ->groupBy('status')->pluck('total', 'status')->all(),
            'events_by_category' => Event::query()
                ->leftJoin('event_categories', 'events.category_id', '=', 'event_categories.id')
                ->selectRaw('coalesce(event_categories.name, "Uncategorized") as category, count(*) as total')
                ->groupBy('category')->pluck('total', 'category')->all(),
            // Bucketed in PHP so the query stays portable (SQLite in tests, MySQL in prod).
            'events_by_month' => Event::query()
                ->selectRaw('coalesce(starts_at, created_at) as month_bucket')
                ->pluck('month_bucket')
                ->filter()
                ->map(fn ($value) => \Illuminate\Support\Carbon::parse($value)->format('Y-m'))
                ->countBy()
                ->sortKeys()
                ->all(),
            'top_events' => Event::withCount('rsvps')
                ->orderByDesc('rsvps_count')->limit(5)
                ->get(['id', 'title', 'status'])->toArray(),
            'feedback' => [
                'average_rating' => round((float) Feedback::avg('rating'), 2),
                'responses' => Feedback::count(),
            ],
        ];
    }

    private function rate(int $part, int $whole): float
    {
        return $whole > 0 ? round(($part / $whole) * 100, 1) : 0.0;
    }
}
