<?php

namespace App\Services;

use App\Enums\RsvpStatus;
use App\Models\Event;
use App\Models\Rsvp;
use Illuminate\Validation\ValidationException;

class CapacityService
{
    /** Seats already committed to confirmed RSVPs (guest_count is seats, not rows). */
    public function confirmedSeats(Event $event, ?int $ignoreRsvpId = null): int
    {
        return (int) Rsvp::query()
            ->where('event_id', $event->id)
            ->where('status', RsvpStatus::CONFIRMED->value)
            ->when($ignoreRsvpId, fn ($q) => $q->where('id', '!=', $ignoreRsvpId))
            ->sum('guest_count');
    }

    public function remaining(Event $event, ?int $ignoreRsvpId = null): ?int
    {
        if ($event->capacity === null) {
            return null; // unlimited
        }

        return max(0, $event->capacity - $this->confirmedSeats($event, $ignoreRsvpId));
    }

    public function hasRoom(Event $event, int $seats, ?int $ignoreRsvpId = null): bool
    {
        $remaining = $this->remaining($event, $ignoreRsvpId);

        return $remaining === null || $seats <= $remaining;
    }

    /**
     * Guard a confirmation inside the caller's DB transaction (row lock, §6.3).
     *
     * @throws ValidationException
     */
    public function assertCanConfirm(Event $event, int $seats, ?int $ignoreRsvpId = null): void
    {
        // Lock the event row so two concurrent confirmations cannot overbook.
        Event::query()->whereKey($event->id)->lockForUpdate()->first();

        if (! $this->hasRoom($event, $seats, $ignoreRsvpId)) {
            throw ValidationException::withMessages([
                'capacity' => ['This event has reached its capacity. Please contact the organizer.'],
            ]);
        }
    }
}
