<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\TemplateScope;
use App\Http\Controllers\Controller;
use App\Http\Resources\ThemeResource;
use App\Models\Event;
use App\Models\Theme;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;

class ThemeController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /**
     * GET /api/organizer/themes — O4
     * Global presets plus the organizer's own custom themes.
     */
    public function index(Request $request)
    {
        $themes = Theme::where('is_active', true)
            ->where(fn ($q) => $q
                ->where('scope', TemplateScope::GLOBAL->value)
                ->orWhere('owner_id', $request->user('sanctum')->id))
            ->orderBy('scope')->orderBy('name')
            ->get();

        return ApiResponse::data(ThemeResource::collection($themes)->resolve());
    }

    /**
     * POST /api/organizer/themes — O5 customizer
     * Either apply an existing theme to an event, or save a new custom theme.
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'name' => ['required_without:theme_id', 'string', 'min:2', 'max:120'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'colors' => ['nullable', 'array'],
            'fonts' => ['nullable', 'array'],
        ]);

        // O4 — apply an existing theme to the event.
        if (! empty($data['theme_id']) && ! empty($data['event_id'])) {
            $event = Event::findOrFail($data['event_id']);
            $old = $event->theme_id;
            $event->update(['theme_id' => $data['theme_id']]);
            $this->audit->log('event.theme_applied', $event, ['theme_id' => $old], ['theme_id' => $data['theme_id']]);

            return ApiResponse::data(new ThemeResource($event->fresh('theme')->theme), 'Theme applied to the event.');
        }

        // O5 — save an organizer-scoped custom theme.
        $theme = Theme::create([
            'name' => $data['name'],
            'slug' => Slug::unique('themes', $data['name']),
            'scope' => TemplateScope::ORGANIZER->value,
            'owner_id' => $request->user('sanctum')->id,
            'colors' => $data['colors'] ?? [],
            'fonts' => $data['fonts'] ?? ['display' => 'Hanken Grotesk', 'body' => 'Inter'],
            'is_active' => true,
        ]);

        if (! empty($data['event_id'])) {
            Event::whereKey($data['event_id'])->update(['theme_id' => $theme->id]);
        }

        $this->audit->log('theme.created', $theme, [], ['name' => $theme->name]);

        return ApiResponse::created(new ThemeResource($theme), 'Custom theme saved.');
    }
}
