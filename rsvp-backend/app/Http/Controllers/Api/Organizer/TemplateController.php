<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\TemplateScope;
use App\Http\Controllers\Controller;
use App\Http\Resources\TemplateResource;
use App\Models\Event;
use App\Models\Template;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;

class TemplateController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/organizer/templates — O6 */
    public function index(Request $request)
    {
        $templates = Template::with('theme')
            ->where('is_active', true)
            ->where(fn ($q) => $q
                ->where('scope', TemplateScope::GLOBAL->value)
                ->orWhere('owner_id', $request->user('sanctum')->id))
            ->orderBy('name')
            ->get();

        return ApiResponse::data(TemplateResource::collection($templates)->resolve());
    }

    /**
     * POST /api/organizer/templates — O6
     * Blocks are stored as data; the frontend renders and sanitises them (DOMPurify).
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'name' => ['required_without:template_id', 'string', 'min:2', 'max:120'],
            'template_id' => ['nullable', 'integer', 'exists:templates,id'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'blocks' => ['nullable', 'array'],
            'blocks.*.type' => ['required_with:blocks', 'string', 'max:40'],
            'blocks.*.title' => ['nullable', 'string', 'max:200'],
            'blocks.*.subtitle' => ['nullable', 'string', 'max:200'],
            'blocks.*.body' => ['nullable', 'string', 'max:5000'],
        ]);

        // Apply a template to an event.
        if (! empty($data['template_id']) && ! empty($data['event_id'])) {
            $event = Event::findOrFail($data['event_id']);
            $old = $event->template_id;
            $event->update(['template_id' => $data['template_id']]);
            $this->audit->log('event.template_applied', $event, ['template_id' => $old], ['template_id' => $data['template_id']]);

            return ApiResponse::data(new TemplateResource($event->fresh('template')->template), 'Template applied to the event.');
        }

        $template = Template::create([
            'name' => $data['name'],
            'slug' => Slug::unique('templates', $data['name']),
            'scope' => TemplateScope::ORGANIZER->value,
            'owner_id' => $request->user('sanctum')->id,
            'theme_id' => $data['theme_id'] ?? null,
            'blocks' => $data['blocks'] ?? [],
            'is_active' => true,
        ]);

        if (! empty($data['event_id'])) {
            Event::whereKey($data['event_id'])->update(['template_id' => $template->id]);
        }

        $this->audit->log('template.created', $template, [], ['name' => $template->name]);

        return ApiResponse::created(new TemplateResource($template->load('theme')), 'Template saved.');
    }
}
