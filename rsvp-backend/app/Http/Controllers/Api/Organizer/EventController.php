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
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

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

    /**
     * POST /api/organizer/events/{event}/banner — O4 banner customisation.
     *
     * One multipart request saves the copy/styling and (optionally) replaces
     * the image, so the organizer's live preview lands in a single write. The
     * config is stored as JSON on the event and the path is mirrored into the
     * legacy `banner_path` column the invitation already understands.
     */
    public function updateBanner(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'image' => ['nullable', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:8192'],
            'remove_image' => ['sometimes', 'boolean'],
            'title' => ['nullable', 'string', 'max:160'],
            'subtitle' => ['nullable', 'string', 'max:220'],
            'font' => ['nullable', 'string', Rule::in([
                'display', 'sans', 'elegant-serif', 'modern-sans', 'script', 'handwritten',
                'classic-wedding', 'minimalist', 'luxury-editorial', 'romantic', 'vintage',
                'modern-elegant', 'slab-serif', 'monospace', 'condensed-sans', 'poster-display',
                'geometric-sans', 'classic-sans', 'traditional-serif', 'blackletter',
            ])],
            'align' => ['nullable', 'string', Rule::in(['left', 'center', 'right'])],
            'colors' => ['nullable', 'array'],
            'colors.bg' => ['nullable', 'string', 'max:24'],
            'colors.ink' => ['nullable', 'string', 'max:24'],
            'colors.primary' => ['nullable', 'string', 'max:24'],
            'colors.accent' => ['nullable', 'string', 'max:24'],
            'focus_x' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'focus_y' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'zoom' => ['nullable', 'numeric', 'min:1', 'max:3'],
            'height' => ['nullable', 'integer', 'min:160', 'max:640'],
            'overlay' => ['nullable', 'numeric', 'min:0', 'max:0.85'],
            'show_overlay' => ['sometimes', 'boolean'],
        ]);

        $banner = $event->banner ?? [];
        $disk = Storage::disk('public');

        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('banners/'.$event->organizer_id, 'public');

            if (! $path) {
                return ApiResponse::error('The banner image could not be stored. Please try again.', 422);
            }

            if (! empty($banner['path'])) {
                $disk->delete($banner['path']);
            }

            $banner['path'] = $path;
            $banner['url'] = '/api/media/'.$path;
        } elseif (! empty($data['remove_image'])) {
            if (! empty($banner['path'])) {
                $disk->delete($banner['path']);
            }

            unset($banner['path'], $banner['url']);
        }

        foreach (['title', 'subtitle', 'font', 'align'] as $key) {
            if (array_key_exists($key, $data)) {
                $banner[$key] = $data[$key];
            }
        }

        $banner['colors'] = array_merge([
            'bg' => '#0B1F33',
            'ink' => '#F7F3E8',
            'primary' => '#C8A96A',
            'accent' => '#7FB7A3',
        ], $banner['colors'] ?? [], $data['colors'] ?? []);

        $banner['focus_x'] = isset($data['focus_x']) ? (float) $data['focus_x'] : (float) ($banner['focus_x'] ?? 50);
        $banner['focus_y'] = isset($data['focus_y']) ? (float) $data['focus_y'] : (float) ($banner['focus_y'] ?? 50);
        $banner['zoom'] = isset($data['zoom']) ? (float) $data['zoom'] : (float) ($banner['zoom'] ?? 1);
        $banner['height'] = isset($data['height']) ? (int) $data['height'] : (int) ($banner['height'] ?? 320);
        $banner['overlay'] = isset($data['overlay']) ? (float) $data['overlay'] : (float) ($banner['overlay'] ?? 0.35);
        $banner['show_overlay'] = array_key_exists('show_overlay', $data)
            ? (bool) $data['show_overlay']
            : (bool) ($banner['show_overlay'] ?? true);

        $old = $event->only(['banner_path']);
        $event->update([
            'banner' => $banner,
            'banner_path' => $banner['path'] ?? null,
        ]);
        $this->audit->log('event.banner_updated', $event, $old, ['banner_path' => $event->banner_path]);

        return ApiResponse::data(
            new EventResource($event->fresh(['category', 'theme', 'template'])),
            'Banner saved.',
        );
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
