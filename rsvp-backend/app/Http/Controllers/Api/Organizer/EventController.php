<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;

class EventController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/events — O2 */
    public function index(Request $request)
    {
        $events = Event::with(['category', 'theme'])
            ->withCount(['guests', 'rsvps'])
            ->where('organizer_id', $request->user('sanctum')->id)
            ->when($request->filled('search'), fn ($q) => $q->where('title', 'like', '%'.$request->string('search').'%'))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return ApiResponse::paginate($events, EventResource::class);
    }

    /** POST /api/organizer/events — O3 */
    public function store(StoreEventRequest $request)
    {
        $data = $request->validated();
        $data['organizer_id'] = $request->user('sanctum')->id;
        $data['slug'] = Slug::unique('events', $data['title']);
        $data['status'] = $data['status'] ?? EventStatus::DRAFT->value;

        $event = Event::create($data);
        $this->audit->log('event.created', $event, [], ['title' => $event->title]);

        return ApiResponse::created(new EventResource($event->load(['category', 'theme', 'template'])), 'Event created.');
    }

    /** GET /api/organizer/events/{event} */
    public function show(Event $event)
    {
        return ApiResponse::resource(
            new EventResource($event->load(['category', 'theme', 'template'])->loadCount(['guests', 'rsvps']))
        );
    }

    /** PUT /api/organizer/events/{event} — O3 */
    public function update(UpdateEventRequest $request, Event $event)
    {
        $old = $event->only(['title', 'status', 'starts_at', 'venue_name', 'capacity']);
        $data = $request->validated();

        if (isset($data['title']) && $data['title'] !== $event->title) {
            $data['slug'] = Slug::unique('events', $data['title'], $event->id);
        }

        $event->update($data);
        $this->audit->log('event.updated', $event, $old, $data);

        return ApiResponse::data(new EventResource($event->fresh(['category', 'theme', 'template'])), 'Event updated.');
    }

    /** DELETE /api/organizer/events/{event} */
    public function destroy(Event $event)
    {
        $this->audit->log('event.deleted', $event, ['title' => $event->title], []);
        $event->delete();

        return ApiResponse::message('Event deleted.');
    }

    /** POST /api/organizer/events/{event}/publish — O2 */
    public function publish(Event $event)
    {
        $old = $event->status->value;
        $event->update(['status' => EventStatus::PUBLISHED->value]);
        $this->audit->log('event.published', $event, ['status' => $old], ['status' => 'published']);

        return ApiResponse::data(new EventResource($event->fresh()), 'Event published.');
    }

    /** POST /api/organizer/events/{event}/duplicate */
    public function duplicate(Request $request, Event $event)
    {
        $copy = $event->replicate(['slug']);
        $copy->title = $event->title.' (Copy)';
        $copy->slug = Slug::unique('events', $copy->title);
        $copy->status = EventStatus::DRAFT->value;
        $copy->organizer_id = $request->user('sanctum')->id;
        $copy->save();

        $this->audit->log('event.duplicated', $copy, [], ['from' => $event->id]);

        return ApiResponse::created(new EventResource($copy), 'Event duplicated.');
    }
}
