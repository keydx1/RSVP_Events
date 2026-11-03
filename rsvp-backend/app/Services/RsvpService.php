<?php

namespace App\Services;

use App\Enums\RsvpStatus;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RsvpService
{
    public function __construct(
        private CapacityService $capacity,
        private TicketService $tickets,
    ) {}

    /**
     * Create or update the single RSVP for a guest (§G2/G4, unique event+guest).
     */
    public function submit(Guest $guest, array $data): Rsvp
    {
        $event = $guest->event;

        if (! $event->isRsvpOpen()) {
            throw ValidationException::withMessages([
                'status' => ['RSVP is closed for this event.'],
            ]);
        }

        $status = RsvpStatus::from($data['status']);
        $requested = (int) ($data['guest_count'] ?? 1);
        $maxSeats = 1 + (int) $guest->plus_ones_allowed;

        if ($requested > $maxSeats) {
            throw ValidationException::withMessages([
                'guest_count' => ["You may bring at most {$guest->plus_ones_allowed} plus-one(s)."],
            ]);
        }

        return DB::transaction(function () use ($guest, $event, $status, $requested, $data) {
            $existing = Rsvp::where('event_id', $event->id)->where('guest_id', $guest->id)->first();

            if ($status->consumesCapacity()) {
                $this->capacity->assertCanConfirm($event, $requested, $existing?->id);
            }

            $rsvp = Rsvp::updateOrCreate(
                ['event_id' => $event->id, 'guest_id' => $guest->id],
                [
                    'status' => $status->value,
                    'guest_count' => $requested,
                    'dietary_restrictions' => $data['dietary_restrictions'] ?? null,
                    'message' => $data['message'] ?? null,
                    'responded_at' => now(),
                ]
            );

            if ($status->entitlesTicket()) {
                $this->tickets->issueFor($rsvp);
            }

            return $rsvp->fresh(['guest', 'ticket']);
        });
    }

    /** Cancel (delete) an RSVP when the event has not started (§G4). */
    public function cancel(Guest $guest): void
    {
        DB::transaction(function () use ($guest) {
            $rsvp = Rsvp::where('event_id', $guest->event_id)->where('guest_id', $guest->id)->first();

            if (! $rsvp) {
                throw ValidationException::withMessages(['rsvp' => ['There is no RSVP to cancel.']]);
            }

            $rsvp->ticket?->delete();
            $rsvp->delete();
        });
    }
}
