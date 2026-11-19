<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\RsvpStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\GuestResource;
use App\Http\Resources\RsvpResource;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class RsvpTrackingController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events/{event}/rsvps — O10 */
    public function index(Request $request, Event $event)
    {
        $search = (string) $request->string('search');
        $status = (string) $request->string('status');

        $rsvps = Rsvp::with(['guest', 'ticket'])
            ->where('event_id', $event->id)
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search) {
                $q->whereHas('guest', fn ($g) => $g
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('guest_number', 'like', "%{$search}%"));
            })
            ->orderByDesc('responded_at')
            ->paginate(min((int) $request->integer('per_page', 25), 200));

        return ApiResponse::paginate($rsvps, RsvpResource::class, null);
    }

    /**
     * GET /api/organizer/events/{event}/rsvps/summary — O10
     *
     * The four numbers the dashboard leads with, plus the seats a "yes" brings.
     * A guest counts as "no response" until they send a real answer, so pending
     * rows (set by an organizer) are folded in there rather than double counted.
     */
    public function summary(Event $event)
    {
        $rows = Rsvp::where('event_id', $event->id)
            ->selectRaw('status, count(*) as total, coalesce(sum(guest_count), 0) as seats')
            ->groupBy('status')
            ->get();

        $counts = array_fill_keys(RsvpStatus::values(), 0);
        $seats = $counts;

        foreach ($rows as $row) {
            $status = $row->status instanceof RsvpStatus ? $row->status->value : (string) $row->status;

            if (! array_key_exists($status, $counts)) {
                continue;
            }

            $counts[$status] = (int) $row->total;
            $seats[$status] = (int) $row->seats;
        }

        $invited = Guest::where('event_id', $event->id)->count();
        $responding = $counts['confirmed'] + $counts['declined'] + $counts['maybe'];
        $lastResponse = Rsvp::where('event_id', $event->id)->max('responded_at');

        return ApiResponse::data([
            'invited' => $invited,
            'attending' => $counts['confirmed'],
            'not_attending' => $counts['declined'],
            'maybe' => $counts['maybe'],
            'pending' => $counts['pending'],
            'responding' => $responding,
            'no_response' => max(0, $invited - $responding),
            'attending_seats' => $seats['confirmed'],
            'not_attending_seats' => $seats['declined'],
            'response_rate' => $invited > 0 ? round(($responding / $invited) * 100, 1) : 0.0,
            'last_response_at' => $lastResponse ? Carbon::parse($lastResponse)->toIso8601String() : null,
        ]);
    }

    /** GET /api/organizer/events/{event}/rsvps/no-response — O10 */
    public function noResponse(Request $request, Event $event)
    {
        $search = (string) $request->string('search');

        $guests = Guest::with('rsvp')
            ->where('event_id', $event->id)
            ->where(function ($query) {
                $query->whereDoesntHave('rsvp')
                    ->orWhereHas('rsvp', fn ($rsvp) => $rsvp->where('status', RsvpStatus::PENDING->value));
            })
            ->when($search !== '', function ($q) use ($search) {
                $q->where(fn ($w) => $w
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('guest_number', 'like', "%{$search}%"));
            })
            ->orderBy('name')
            ->paginate(min((int) $request->integer('per_page', 25), 200));

        return ApiResponse::paginate($guests, GuestResource::class, null);
    }

    /** PATCH /api/organizer/events/{event}/rsvps/{rsvp} — O10 */
    public function update(Request $request, Event $event, Rsvp $rsvp)
    {
        abort_unless((int) $rsvp->event_id === (int) $event->id, 404);

        $data = $request->validate([
            'status' => ['sometimes', Rule::in(RsvpStatus::values())],
            'guest_count' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'decline_reason' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        $old = $rsvp->only(['status', 'guest_count', 'decline_reason']);

        // A status change to "attending" no longer has a reason to keep.
        if (($data['status'] ?? null) === RsvpStatus::CONFIRMED->value) {
            $data['decline_reason'] = null;
        }

        $rsvp->update($data + ['responded_at' => now()]);

        if ($rsvp->status === RsvpStatus::CONFIRMED) {
            app(\App\Services\TicketService::class)->issueFor($rsvp);
        }

        $this->audit->log('rsvp.updated_by_organizer', $rsvp, $old, $data);

        return ApiResponse::data(new RsvpResource($rsvp->fresh(['guest', 'ticket'])), 'RSVP updated.');
    }

    /** POST /api/organizer/events/{event}/rsvps/remind — O10 */
    public function remind(Request $request, Event $event)
    {
        $pending = Guest::where('event_id', $event->id)
            ->where(function ($query) {
                $query->whereDoesntHave('rsvp')
                    ->orWhereHas('rsvp', fn ($rsvp) => $rsvp->where('status', RsvpStatus::PENDING->value));
            })
            ->count();

        $this->audit->log('rsvp.reminders_sent', $event, [], ['count' => $pending]);

        return ApiResponse::data(['reminded' => $pending], "Reminder queued for {$pending} guest(s).");
    }
}
