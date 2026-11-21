<?php

namespace App\Services;

use App\Enums\RsvpStatus;
use App\Models\Rsvp;
use App\Models\Ticket;
use Illuminate\Support\Str;

class TicketService
{
    public function __construct(private QrService $qr) {}

    /**
     * Issue (or return the existing) ticket for a confirmed RSVP.
     * Ticket codes are opaque and never sequential (§12 QR).
     */
    public function issueFor(Rsvp $rsvp): Ticket
    {
        $existing = Ticket::where('rsvp_id', $rsvp->id)->first();
        if ($existing) {
            return $existing;
        }

        $code = strtoupper(Str::random(4)).'-'.strtoupper(Str::random(8));

        // The RSVP submit and the ticket screen can load at the same moment.
        // `rsvp_id` is unique, so the loser of that race simply receives the
        // ticket the winner issued instead of creating a second one.
        return Ticket::createOrFirst(
            ['rsvp_id' => $rsvp->id],
            [
                'event_id' => $rsvp->event_id,
                'ticket_code' => $code,
                'qr_payload' => $code,
                'issued_at' => now(),
            ]
        );
    }

    /** The ticket for an RSVP, if the RSVP entitles one. */
    public function forRsvp(Rsvp $rsvp): ?Ticket
    {
        if ($rsvp->status !== RsvpStatus::CONFIRMED) {
            return null;
        }

        return Ticket::where('rsvp_id', $rsvp->id)->first();
    }

    /** Build the API shape including a rendered QR image. */
    public function present(Ticket $ticket): array
    {
        $ticket->qr_image = $this->qr->dataUri((string) $ticket->qr_payload);

        return (new \App\Http\Resources\TicketResource($ticket))->resolve();
    }
}
