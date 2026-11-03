<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Resources\RsvpResource;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RsvpTrackingController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events/{event}/rsvps — O10 */
    public function index(Request $request, Event $event)
    {
        $rsvps = Rsvp::with(['guest', 'ticket'])
            ->where('event_id', $event->id)
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), fn ($q) => $q->whereHas('guest', fn ($g) => $g->where('name', 'like', '%'.$request->string('search').'%')))
            ->orderByDesc('responded_at')
            ->paginate(min((int) $request->integer('per_page', 25), 200));

        return ApiResponse::paginate($rsvps, RsvpResource::class, null);
    }

    /** PATCH /api/organizer/events/{event}/rsvps/{rsvp} — O10 */
    public function update(Request $request, Event $event, Rsvp $rsvp)
    {
        abort_unless((int) $rsvp->event_id === (int) $event->id, 404);

        $data = $request->validate([
            'status' => ['sometimes', Rule::in(['pending', 'confirmed', 'declined', 'maybe'])],
            'guest_count' => ['sometimes', 'integer', 'min:1', 'max:20'],
        ]);

        $old = $rsvp->only(['status', 'guest_count']);
        $rsvp->update($data + ['responded_at' => now()]);

        if ($rsvp->status->value === 'confirmed') {
            app(\App\Services\TicketService::class)->issueFor($rsvp);
        }

        $this->audit->log('rsvp.updated_by_organizer', $rsvp, $old, $data);

        return ApiResponse::data(new RsvpResource($rsvp->fresh(['guest', 'ticket'])), 'RSVP updated.');
    }

    /** POST /api/organizer/events/{event}/rsvps/remind — O10 */
    public function remind(Request $request, Event $event)
    {
        $pending = Guest::where('event_id', $event->id)
            ->whereDoesntHave('rsvp')
            ->orWhereHas('rsvp', fn ($q) => $q->where('status', 'pending'))
            ->where('event_id', $event->id)
            ->get();

        $this->audit->log('rsvp.reminders_sent', $event, [], ['count' => $pending->count()]);

        return ApiResponse::data(['reminded' => $pending->count()], "Reminder queued for {$pending->count()} guest(s).");
    }
}
