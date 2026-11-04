<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
//event controller
class EventController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/events — A5 */
    public function index(Request $request)
    {
        $events = Event::with(['organizer', 'category'])
            ->withCount(['guests', 'rsvps'])
            ->when($request->filled('search'), fn ($q) => $q->where('title', 'like', '%'.$request->string('search').'%'))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('organizer_id'), fn ($q) => $q->where('organizer_id', $request->integer('organizer_id')))
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return ApiResponse::paginate($events, EventResource::class);
    }

    /** GET /api/admin/events/{event} */
    public function show(Event $event)
    {
        return ApiResponse::resource(
            new EventResource($event->load(['organizer', 'category', 'theme', 'template'])->loadCount(['guests', 'rsvps']))
        );
    }

    /** PATCH /api/admin/events/{event}/cancel — A5 */
    public function cancel(Event $event)
    {
        $old = $event->status->value;
        $event->update(['status' => EventStatus::CANCELLED->value]);

        $this->audit->log('event.cancelled_by_admin', $event, ['status' => $old], ['status' => 'cancelled']);

        return ApiResponse::data(new EventResource($event->fresh()), 'Event cancelled.');
    }
}
