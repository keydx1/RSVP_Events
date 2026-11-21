<?php

namespace App\Services;

use App\Enums\RsvpStatus;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use Illuminate\Support\Collection;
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
     *
     * There is no deadline or event-status gate here: access to the guest
     * features is granted by the invitation itself.
     *
     * Companions are part of the party: when the guest submits names, the seat
     * count is derived from that list (1 + companions) instead of trusting a
     * separate `guest_count`, so the dashboard, capacity check and seating all
     * agree on one number.
     */
    public function submit(Guest $guest, array $data): Rsvp
    {
        $event = $guest->event;

        // An invitation stays usable after the deadline and after the event:
        // guests can still answer or update their response from their link.
        $status = RsvpStatus::from($data['status']);
        $limit = $event->companionLimitFor($guest);

        /** @var Collection<int, array<string, mixed>> $companions */
        $companions = collect($data['companions'] ?? [])
            ->filter(fn ($companion) => is_array($companion)
                && trim((string) ($companion['name'] ?? '')) !== '')
            ->values();

        $named = $companions->count();

        if ($named > $limit) {
            throw ValidationException::withMessages([
                'companions' => [
                    $limit === 0
                        ? 'This event does not allow plus-ones.'
                        : "You may bring at most {$limit} companion(s).",
                ],
            ]);
        }

        // "How many companions?" is optional. A guest may give names, a count,
        // both or neither; an unnamed companion still reserves a seat.
        $mentionsCompanions = array_key_exists('companions', $data)
            || array_key_exists('companion_count', $data);

        if ($mentionsCompanions) {
            $companionCount = max($named, (int) ($data['companion_count'] ?? 0));
            $requested = 1 + $companionCount;

            if ($companionCount > $limit) {
                throw ValidationException::withMessages([
                    'companion_count' => [
                        $limit === 0
                            ? 'This event does not allow plus-ones.'
                            : "You may bring at most {$limit} companion(s).",
                    ],
                ]);
            }
        } else {
            // Older clients only send guest_count.
            $requested = (int) ($data['guest_count'] ?? 1);

            if ($requested > 1 + $limit) {
                throw ValidationException::withMessages([
                    'guest_count' => ["You may bring at most {$limit} plus-one(s)."],
                ]);
            }
        }

        return DB::transaction(function () use ($guest, $event, $status, $requested, $data, $companions) {
            // Serialise this guest's own submissions. A double click, a retry or
            // two tabs answering together must update the same RSVP instead of
            // racing the unique event+guest index into a 500.
            Guest::whereKey($guest->id)->lockForUpdate()->first();

            $existing = Rsvp::where('event_id', $event->id)->where('guest_id', $guest->id)->first();

            if ($status->consumesCapacity()) {
                $this->capacity->assertCanConfirm($event, $requested, $existing?->id);
            }

            $rsvp = Rsvp::updateOrCreate(
                ['event_id' => $event->id, 'guest_id' => $guest->id],
                [
                    'status' => $status->value,
                    'guest_count' => $status->consumesCapacity() ? $requested : 1,
                    'dietary_restrictions' => $data['dietary_restrictions'] ?? null,
                    'message' => $data['message'] ?? null,
                    // Only a decline carries a reason; flipping back to yes clears it.
                    'decline_reason' => $status === RsvpStatus::DECLINED
                        ? ($data['decline_reason'] ?? null)
                        : null,
                    'responded_at' => now(),
                ]
            );

            $this->syncCompanions($guest, $event, $status, $data, $companions);

            if ($status->entitlesTicket()) {
                $this->tickets->issueFor($rsvp);
            }

            return $rsvp->fresh(['guest', 'ticket', 'companions']);
        }, 3); // Retry the whole answer if MySQL reports a deadlock.
    }

    /** Cancel (delete) an RSVP when the event has not started (§G4). */
    public function cancel(Guest $guest): void
    {
        DB::transaction(function () use ($guest) {
            // Same row lock as submit(): a cancel cannot race an answer.
            Guest::whereKey($guest->id)->lockForUpdate()->first();

            $rsvp = Rsvp::where('event_id', $guest->event_id)->where('guest_id', $guest->id)->first();

            if (! $rsvp) {
                throw ValidationException::withMessages(['rsvp' => ['There is no RSVP to cancel.']]);
            }

            $guest->companions()->delete();
            $rsvp->ticket?->delete();
            $rsvp->delete();
        }, 3);
    }

    /**
     * Replace the guest's companion list with the submitted one.
     *
     * Only a real answer carries names: a decline clears them so a party that
     * is not coming never occupies seats or shows up in attendee totals.
     */
    private function syncCompanions(
        Guest $guest,
        Event $event,
        RsvpStatus $status,
        array $data,
        Collection $companions,
    ): void {
        $submitted = array_key_exists('companions', $data);

        if (! $submitted && $status->consumesCapacity()) {
            return; // RSVP edited through another client: keep the names.
        }

        $guest->companions()->delete();

        if (! $status->consumesCapacity()) {
            return;
        }

        foreach ($companions as $companion) {
            $guest->companions()->create([
                'event_id' => $event->id,
                'name' => trim((string) $companion['name']),
                'email' => $companion['email'] ?? null,
                'phone' => $companion['phone'] ?? null,
                'dietary_restrictions' => $companion['dietary_restrictions'] ?? null,
            ]);
        }
    }
}
