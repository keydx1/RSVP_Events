<?php
//checkin
namespace App\Http\Controllers\Api\Organizer;

use App\Enums\CheckInResult;
use App\Http\Controllers\Controller;
use App\Http\Requests\CheckInRequest;
use App\Http\Resources\CheckInResource;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Ticket;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;

class CheckInController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /**
     * POST /api/organizer/events/{event}/check-in — O11
     * Idempotent: a second scan of the same ticket is recorded as a duplicate and
     * never inflates the attendance count (§11.2 test 12).
     */
    public function store(CheckInRequest $request, Event $event)
    {
        $code = strtoupper(trim($request->validated('ticket_code')));
        $device = $request->validated('device_info');

        $ticket = Ticket::with('rsvp.guest')
            ->where('event_id', $event->id)
            ->where('ticket_code', $code)
            ->first();

        if (! $ticket) {
            $checkIn = CheckIn::create([
                'event_id' => $event->id,
                'scanned_by' => $request->user('sanctum')->id,
                'device_info' => $device,
                'scanned_at' => now(),
                'result' => CheckInResult::INVALID->value,
            ]);

            return ApiResponse::data(new CheckInResource($checkIn), 'Invalid ticket.', 422);
        }

        if ($ticket->checked_in_at !== null) {
            return $this->duplicate($request, $event, $ticket);
        }

        // Claim the ticket atomically. Two scanners that read the same ticket
        // together can only flip the timestamp once, so the loser is recorded
        // as a duplicate scan instead of a second success.
        $claimed = Ticket::whereKey($ticket->id)->whereNull('checked_in_at')->update([
            'checked_in_at' => now(),
        ]);

        if ($claimed === 0) {
            return $this->duplicate($request, $event, $ticket);
        }

        $checkIn = CheckIn::create([
            'event_id' => $event->id,
            'ticket_id' => $ticket->id,
            'guest_id' => $ticket->rsvp?->guest_id,
            'scanned_by' => $request->user('sanctum')->id,
            'device_info' => $device,
            'scanned_at' => now(),
            'result' => CheckInResult::SUCCESS->value,
        ]);

        $this->audit->log('checkin.success', $ticket, [], ['ticket_code' => $ticket->ticket_code]);

        return ApiResponse::data([
            'check_in' => (new CheckInResource($checkIn->load('guest')))->resolve(),
            'guest' => $ticket->rsvp?->guest?->name,
            'attendance' => $this->attendance($event),
        ], 'Checked in.');
    }

    /** DELETE /api/organizer/events/{event}/check-in/{checkIn} — undo */
    public function destroy(Event $event, CheckIn $checkIn)
    {
        abort_unless((int) $checkIn->event_id === (int) $event->id, 404);

        if ($checkIn->ticket_id) {
            \App\Models\Ticket::whereKey($checkIn->ticket_id)->update(['checked_in_at' => null]);
        }

        $checkIn->delete();
        $this->audit->log('checkin.undone', $event, [], ['check_in_id' => $checkIn->id]);

        return ApiResponse::data(['attendance' => $this->attendance($event)], 'Check-in undone.');
    }

    /** GET /api/organizer/events/{event}/check-in — live counter for the scanner UI */
    public function index(Event $event)
    {
        $recent = CheckIn::with('guest')->where('event_id', $event->id)
            ->orderByDesc('scanned_at')->limit(20)->get();

        return ApiResponse::data([
            'attendance' => $this->attendance($event),
            'recent' => CheckInResource::collection($recent)->resolve(),
        ]);
    }

    /** Record and answer a second scan of an already used ticket. */
    private function duplicate(CheckInRequest $request, Event $event, Ticket $ticket)
    {
        $checkIn = CheckIn::create([
            'event_id' => $event->id,
            'ticket_id' => $ticket->id,
            'guest_id' => $ticket->rsvp?->guest_id,
            'scanned_by' => $request->user('sanctum')->id,
            'device_info' => $request->validated('device_info'),
            'scanned_at' => now(),
            'result' => CheckInResult::DUPLICATE->value,
        ]);

        return ApiResponse::data([
            'check_in' => (new CheckInResource($checkIn->load('guest')))->resolve(),
            'attendance' => $this->attendance($event),
        ], 'This ticket was already checked in.');
    }

    private function attendance(Event $event): array
    {
        return [
            'checked_in' => Ticket::where('event_id', $event->id)->whereNotNull('checked_in_at')->count(),
            'expected' => (int) \App\Models\Rsvp::where('event_id', $event->id)->where('status', 'confirmed')->sum('guest_count'),
            'duplicates' => CheckIn::where('event_id', $event->id)->where('result', 'duplicate')->count(),
        ];
    }
}
