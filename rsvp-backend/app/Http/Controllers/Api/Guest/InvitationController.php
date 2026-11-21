<?php

namespace App\Http\Controllers\Api\Guest;

use App\Enums\RsvpStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CheckInRequest;
use App\Http\Requests\FeedbackRequest;
use App\Http\Requests\SubmitRsvpRequest;
use App\Http\Resources\EventResource;
use App\Http\Resources\FeedbackResource;
use App\Http\Resources\GuestResource;
use App\Http\Resources\RsvpResource;
use App\Http\Resources\TemplateResource;
use App\Http\Resources\ThemeResource;
use App\Http\Resources\TicketResource;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\Ticket;
use App\Services\QrService;
use App\Services\RsvpService;
use App\Services\TicketService;
use App\Support\ApiResponse;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class InvitationController extends Controller
{
    public function __construct(
        private RsvpService $rsvps,
        private TicketService $tickets,
        private QrService $qr,
    ) {}
//guest
    /** Resolve a guest by its opaque invitation token (or 404). */
    private function guest(string $token): Guest
    {
        $guest = Guest::with([
            'event.theme', 'event.template', 'rsvp.ticket', 'rsvp.companions',
            'companions', 'seatAssignment.table',
        ])
            ->where('invitation_token', $token)
            ->first();

        abort_if(! $guest, 404, 'Invitation not found.');

        return $guest;
    }

    /** GET /api/invitations/{token} — G1 */
    public function show(string $token)
    {
        $guest = $this->guest($token);
        $event = $guest->event;

        return ApiResponse::data([
            'guest' => (new GuestResource($guest))->resolve(),
            'event' => (new EventResource($event))->resolve(),
            'theme' => $event->theme ? (new ThemeResource($event->theme))->resolve() : null,
            'template' => $event->template ? (new TemplateResource($event->template))->resolve() : null,
            'rsvp' => $guest->rsvp ? (new RsvpResource($guest->rsvp))->resolve() : null,
            'permissions' => $this->permissions($guest, $event),
            'seating' => $this->seating($guest),
        ]);
    }

    /** GET /api/invitations/{token}/rsvp — G3 */
    public function showRsvp(string $token)
    {
        $guest = $this->guest($token);

        if (! $guest->rsvp) {
            return ApiResponse::data(null, 'No RSVP has been submitted yet.', 200);
        }

        return ApiResponse::data([
            'rsvp' => (new RsvpResource($guest->rsvp))->resolve(),
            'event' => (new EventResource($guest->event))->resolve(),
            'ticket' => $guest->rsvp->ticket
                ? $this->tickets->present($guest->rsvp->ticket)
                : null,
        ]);
    }

    /** POST /api/invitations/{token}/rsvp — G2 */
    public function submitRsvp(SubmitRsvpRequest $request, string $token)
    {
        $guest = $this->guest($token);
        $rsvp = $this->rsvps->submit($guest, $request->validated());

        return ApiResponse::data([
            'rsvp' => (new RsvpResource($rsvp->load(['guest', 'companions'])))->resolve(),
            'ticket' => $rsvp->ticket ? $this->tickets->present($rsvp->ticket) : null,
            'permissions' => $this->permissions($rsvp->guest->load('event'), $rsvp->event),
        ], 'RSVP confirmed.');
    }

    /** PUT /api/invitations/{token}/rsvp — G4 */
    public function updateRsvp(SubmitRsvpRequest $request, string $token)
    {
        $guest = $this->guest($token);
        $rsvp = $this->rsvps->submit($guest, $request->validated());

        return ApiResponse::data([
            'rsvp' => (new RsvpResource($rsvp->load(['guest', 'companions'])))->resolve(),
            'ticket' => $rsvp->ticket ? $this->tickets->present($rsvp->ticket) : null,
        ], 'RSVP updated.');
    }

    /** DELETE /api/invitations/{token}/rsvp — G4 */
    public function cancelRsvp(string $token)
    {
        $guest = $this->guest($token);
        $this->rsvps->cancel($guest);

        return ApiResponse::message('RSVP cancelled.');
    }

    /** GET /api/invitations/{token}/ticket — G5 */
    public function ticket(string $token)
    {
        $guest = $this->guest($token);
        $rsvp = $guest->rsvp;

        if (! $rsvp || $rsvp->status !== RsvpStatus::CONFIRMED) {
            return ApiResponse::error('Please confirm your RSVP first to receive a ticket.', 404);
        }

        $ticket = $this->tickets->issueFor($rsvp);

        return ApiResponse::data([
            'ticket' => $this->tickets->present($ticket),
            'event' => (new EventResource($guest->event))->resolve(),
            'guest' => (new GuestResource($guest))->resolve(),
        ]);
    }

    /** GET /api/invitations/{token}/ticket.pdf — G5 */
    public function ticketPdf(string $token)
    {
        $guest = $this->guest($token);
        $rsvp = $guest->rsvp;

        abort_if(! $rsvp || $rsvp->status !== RsvpStatus::CONFIRMED, 404, 'No ticket available.');

        $ticket = $this->tickets->issueFor($rsvp);
        $event = $guest->event;

        $pdf = Pdf::loadView('tickets.pdf', [
            'guest' => $guest,
            'event' => $event,
            'ticket' => $ticket,
            'qrSvg' => $this->qr->svg((string) $ticket->qr_payload, 220),
        ])->setPaper('a4');

        return $pdf->download("ticket-{$ticket->ticket_code}.pdf");
    }

    /** GET /api/invitations/{token}/calendar.ics — G6 */
    public function calendar(string $token)
    {
        $guest = $this->guest($token);
        $event = $guest->event;

        $start = ($event->starts_at ?? now())->copy();
        $end = ($event->ends_at ?? $start->copy()->addHours(2));

        $ics = $this->buildIcs($event, $start, $end);
        $filename = 'event-'.$event->slug.'.ics';

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /** POST /api/invitations/{token}/feedback — G7 */
    public function feedback(FeedbackRequest $request, string $token)
    {
        $guest = $this->guest($token);
        $event = $guest->event;

        // Every guest feature is open as soon as the invitation is received, so
        // feedback is accepted before, during and after the event.
        $values = [
            'rating' => $request->validated('rating'),
            'comment' => $request->validated('comment'),
            'would_recommend' => $request->validated('would_recommend'),
            'submitted_at' => now(),
        ];

        // Two taps on "submit" must not race the unique event+guest index.
        $feedback = Feedback::query()->createOrFirst(
            ['event_id' => $event->id, 'guest_id' => $guest->id],
            $values,
        );

        if (! $feedback->wasRecentlyCreated) {
            $feedback->forceFill($values)->save();
        }

        return ApiResponse::data(new FeedbackResource($feedback), 'Thank you for your feedback.');
    }

    /** GET /api/events/{slug}/public — G6 */
    public function publicEvent(string $slug)
    {
        $event = Event::with(['theme', 'template', 'category'])->where('slug', $slug)->firstOrFail();

        return ApiResponse::data([
            'event' => (new EventResource($event))->resolve(),
            'theme' => $event->theme ? (new ThemeResource($event->theme))->resolve() : null,
            'template' => $event->template ? (new TemplateResource($event->template))->resolve() : null,
            'rsvp_open' => $event->isRsvpOpen(),
            'capacity_remaining' => app(\App\Services\CapacityService::class)->remaining($event),
        ]);
    }

    /**
     * The guest's assigned table and seat, including each companion's seat.
     * Null until the organizer seats the party, so the invitation can simply
     * omit the card rather than show an empty assignment.
     */
    private function seating(Guest $guest): ?array
    {
        $assignment = $guest->seatAssignment;

        if (! $assignment) {
            return null;
        }

        $companions = $guest->rsvp?->status === RsvpStatus::CONFIRMED
            ? ($guest->companions ?? collect())
            : collect();

        $seats = [];

        foreach ($companions->values() as $index => $companion) {
            $seats[] = [
                'name' => $companion->name,
                'seat_number' => $assignment->seat_number + $index + 1,
            ];
        }

        return [
            'table_id' => $assignment->seating_table_id,
            'table_name' => $assignment->table?->name,
            'seat_number' => $assignment->seat_number,
            'seats' => $seats,
        ];
    }

    /**
     * Guest feature rules (§4.3 rule 2) — never removal.
     *
     * A received invitation is the only credential a guest needs, so access
     * never depends on the event date or its RSVP deadline: the same seven
     * features stay reachable before, during and after the event. Flags that
     * depend on the guest's own data (an RSVP or a confirmed ticket) stay
     * false until that data exists; rsvp_open / event_over are informational.
     */
    private function permissions(Guest $guest, Event $event): array
    {
        $rsvp = $guest->rsvp;
        $confirmed = $rsvp && $rsvp->status === RsvpStatus::CONFIRMED;

        return [
            'invitation' => true,
            'rsvp_form' => true,
            'confirmation' => (bool) $rsvp,
            'manage_rsvp' => (bool) $rsvp,
            'ticket' => $confirmed,
            'details' => true,
            'feedback' => true,
            'rsvp_open' => $event->isRsvpOpen(),
            'event_over' => $event->isOver(),
        ];
    }

    private function buildIcs(Event $event, Carbon $start, Carbon $end): string
    {
        $uid = 'event-'.$event->id.'@rsvp';
        $stamp = now()->utc()->format('Ymd\THis\Z');
        $location = trim(($event->venue_name ?? '').' '.($event->venue_address ?? ''));

        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//RSVP//Event//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            'UID:'.$uid,
            'DTSTAMP:'.$stamp,
            'DTSTART:'.$start->copy()->utc()->format('Ymd\THis\Z'),
            'DTEND:'.$end->copy()->utc()->format('Ymd\THis\Z'),
            'SUMMARY:'.$this->escapeIcs($event->title),
            'DESCRIPTION:'.$this->escapeIcs((string) $event->description),
            'LOCATION:'.$this->escapeIcs($location),
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        return implode("\r\n", $lines)."\r\n";
    }

    private function escapeIcs(?string $text): string
    {
        return str_replace([',', ';', "\n"], ['\,', '\;', '\n'], (string) $text);
    }
}
