<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Enums\TemplateScope;
use App\Http\Controllers\Controller;
use App\Http\Resources\TemplateResource;
use App\Models\Event;
use App\Models\Template;
use App\Models\User;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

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
     * Creates a template, updates one of the organizer's own templates, or
     * applies a template to an event. Blocks are stored as data; the frontend
     * renders and sanitises them (DOMPurify).
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'name' => ['required_without:template_id', 'string', 'min:2', 'max:120'],
            'template_id' => ['nullable', 'integer', 'exists:templates,id'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            ...$this->blockRules(),
            ...$this->designRules(),
        ]);

        $user = $request->user('sanctum');
        $design = $this->normalizeDesign($data['design'] ?? null);

        if ($design && $this->photoIsMissing($design)) {
            return $this->missingPhotoError();
        }

        $template = null;
        $created = false;

        if (! empty($data['template_id'])) {
            $template = Template::findOrFail($data['template_id']);

            if (! $this->canUse($user, $template)) {
                return ApiResponse::error('You cannot use this template.', 403);
            }

            // Editing an organizer's own design keeps one row instead of
            // filling the library with near-identical copies.
            if ($design && $template->owner_id === $user->id) {
                $this->applyDesign($template, $design, $data);
            } elseif ($design && $template->scope === TemplateScope::GLOBAL) {
                // A global preset is read-only for organizers: customising it
                // saves a copy of their own instead of changing everyone's.
                $template = $this->createTemplate($user, $data, $design);
                $created = true;
            }
        }

        // Apply a template to an event.
        if (! empty($data['event_id'])) {
            $event = Event::findOrFail($data['event_id']);

            if (! $this->canUseEvent($user, $event)) {
                return ApiResponse::error('You do not own this event.', 403);
            }

            if (! $template) {
                $template = $this->createTemplate($user, $data, $design);
                $created = true;
            }

            $old = $event->template_id;
            $event->update(['template_id' => $template->id]);
            $this->audit->log('event.template_applied', $event, ['template_id' => $old], ['template_id' => $template->id]);

            if ($created) {
                $this->audit->log('template.created', $template, [], ['name' => $template->name]);

                return ApiResponse::created(new TemplateResource($template->load('theme')), 'Template saved.');
            }

            return ApiResponse::data(new TemplateResource($template->fresh('theme')), 'Template applied to the event.');
        }

        if ($template) {
            if ($created) {
                $this->audit->log('template.created', $template, [], ['name' => $template->name]);

                return ApiResponse::created(new TemplateResource($template->load('theme')), 'Template saved.');
            }

            return ApiResponse::data(new TemplateResource($template->fresh('theme')), 'Template updated.');
        }

        $template = $this->createTemplate($user, $data, $design);
        $this->audit->log('template.created', $template, [], ['name' => $template->name]);

        return ApiResponse::created(new TemplateResource($template->load('theme')), 'Template saved.');
    }

    /**
     * PUT/PATCH /api/organizer/templates/{template} — O6
     * Saves a design back onto the organizer's own template.
     */
    public function update(Request $request, Template $template)
    {
        $user = $request->user('sanctum');

        if (! $this->canEdit($user, $template)) {
            return ApiResponse::error('You cannot edit this template.', 403);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'theme_id' => ['sometimes', 'nullable', 'integer', 'exists:themes,id'],
            ...$this->blockRules(),
            ...$this->designRules(),
        ]);

        $design = $this->normalizeDesign($data['design'] ?? null);

        if ($design && $this->photoIsMissing($design)) {
            return $this->missingPhotoError();
        }

        $old = $template->only(['name', 'theme_id', 'blocks', 'design']);

        $template->fill([
            'name' => $data['name'] ?? $template->name,
            'theme_id' => array_key_exists('theme_id', $data) ? $data['theme_id'] : $template->theme_id,
            'blocks' => $data['blocks'] ?? $template->blocks,
        ]);

        if ($design) {
            $template->fill([
                'design' => $design,
                'orientation' => $design['orientation'],
                'photo_path' => $design['photo']['path'] ?? null,
            ]);
        }

        $template->save();
        $this->audit->log('template.updated', $template, $old, [
            'name' => $template->name,
            'theme_id' => $template->theme_id,
            'blocks' => $template->blocks,
            'design' => $template->design,
        ]);

        return ApiResponse::data(new TemplateResource($template->fresh('theme')), 'Template updated.');
    }

    /**
     * DELETE /api/organizer/templates/{template} — O6
     * Removes the organizer's template; events that used it fall back to the
     * default invitation instead of keeping a dangling reference.
     */
    public function destroy(Request $request, Template $template)
    {
        if (! $this->canEdit($request->user('sanctum'), $template)) {
            return ApiResponse::error('You cannot delete this template.', 403);
        }

        Event::where('template_id', $template->id)->update(['template_id' => null]);

        $this->audit->log('template.deleted', $template, ['name' => $template->name], []);
        $template->delete();

        return ApiResponse::message('Template deleted.');
    }

    /**
     * POST /api/organizer/templates/photo — O6
     * Stores an uploaded invitation photo and returns the path design JSON keeps.
     */
    public function uploadPhoto(Request $request)
    {
        $request->validate([
            'photo' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:8192'],
        ]);

        $path = $request->file('photo')->store(
            'templates/'.$request->user('sanctum')->id,
            'public',
        );

        if (! $path) {
            return ApiResponse::error('The photo could not be stored. Please try again.', 422);
        }

        $dimensions = @getimagesize(Storage::disk('public')->path($path)) ?: [null, null];

        return ApiResponse::created([
            'path' => $path,
            'url' => '/api/media/'.$path,
            'width' => $dimensions[0] ?? null,
            'height' => $dimensions[1] ?? null,
        ], 'Photo uploaded.');
    }

    /** Blocks shared by the create and update payloads. */
    private function blockRules(): array
    {
        return [
            'blocks' => ['nullable', 'array'],
            'blocks.*.type' => ['required_with:blocks', 'string', 'max:40'],
            'blocks.*.title' => ['nullable', 'string', 'max:200'],
            'blocks.*.subtitle' => ['nullable', 'string', 'max:200'],
            'blocks.*.body' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /** The structured designer payload shared by create and update. */
    private function designRules(): array
    {
        return [
            'design' => ['nullable', 'array'],
            'design.preset' => ['nullable', 'string', 'max:40'],
            'design.headline' => ['nullable', 'string', 'max:160'],
            'design.subtitle' => ['nullable', 'string', 'max:160'],
            'design.message' => ['nullable', 'string', 'max:800'],
            'design.footer' => ['nullable', 'string', 'max:240'],
            'design.palette' => ['nullable', 'array'],
            'design.palette.bg' => ['nullable', 'string', 'max:24'],
            'design.palette.ink' => ['nullable', 'string', 'max:24'],
            'design.palette.muted' => ['nullable', 'string', 'max:24'],
            'design.palette.primary' => ['nullable', 'string', 'max:24'],
            'design.palette.accent' => ['nullable', 'string', 'max:24'],
            // Portrait or landscape layout.
            'design.orientation' => ['nullable', 'string', Rule::in(['portrait', 'landscape'])],
            // Uploaded photo: where it lives plus how it is framed.
            'design.photo' => ['nullable', 'array'],
            'design.photo.path' => [
                'required_with:design.photo',
                'string',
                'max:255',
                'starts_with:templates/',
                'not_regex:/\.\./',
            ],
            'design.photo.fit' => ['nullable', 'string', Rule::in(['cover', 'contain'])],
            'design.photo.position_x' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'design.photo.position_y' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'design.photo.zoom' => ['nullable', 'numeric', 'min:1', 'max:3'],
            // Transparency of the uploaded photo, 0 (invisible) to 1 (solid).
            'design.photo.opacity' => ['nullable', 'numeric', 'min:0', 'max:1'],
            // Typography pairings. `sans`/`display` are the legacy values saved
            // before the designer offered named pairings; they stay valid so old
            // designs keep loading.
            'design.font' => ['nullable', 'string', Rule::in([
                'display', 'sans',
                'elegant-serif', 'modern-sans', 'script', 'handwritten',
                'classic-wedding', 'minimalist', 'luxury-editorial',
                'romantic', 'vintage', 'modern-elegant',
                'slab-serif', 'monospace', 'condensed-sans', 'poster-display',
                'geometric-sans', 'classic-sans', 'traditional-serif', 'blackletter',
            ])],
            'design.align' => ['nullable', 'string', 'in:center,left'],
            'design.ornament' => ['nullable', 'string', 'in:frame,band,dots,line,none'],
            // Where the organizer dragged the built-in copy (cqw units).
            'design.text_offsets' => ['nullable', 'array'],
            'design.text_offsets.*.x' => ['nullable', 'numeric', 'min:-80', 'max:80'],
            'design.text_offsets.*.y' => ['nullable', 'numeric', 'min:-80', 'max:80'],
            'design.text_offsets.*.scale_x' => ['nullable', 'numeric', 'min:0.25', 'max:4'],
            'design.text_offsets.*.scale_y' => ['nullable', 'numeric', 'min:0.25', 'max:4'],
            // The main photo block can be moved and stretched on the canvas too.
            'design.photo_adjust' => ['nullable', 'array'],
            'design.photo_adjust.x' => ['nullable', 'numeric', 'min:-80', 'max:80'],
            'design.photo_adjust.y' => ['nullable', 'numeric', 'min:-80', 'max:80'],
            'design.photo_adjust.scale_x' => ['nullable', 'numeric', 'min:0.25', 'max:4'],
            'design.photo_adjust.scale_y' => ['nullable', 'numeric', 'min:0.25', 'max:4'],
            'design.photo_as_background' => ['nullable', 'boolean'],
            // The canvas background can be removed, and built-in copy blocks
            // can be deleted, both without clearing the rest of the design.
            'design.background_removed' => ['nullable', 'boolean'],
            'design.hidden_text_fields' => ['nullable', 'array', 'max:6'],
            'design.hidden_text_fields.*' => [
                'string',
                Rule::in(['subtitle', 'headline', 'meta', 'message', 'footer', 'deadline']),
            ],
            // Text typed over the event-derived date & venue / deadline lines.
            // Absent or empty means the event's own details are shown instead.
            'design.text_overrides' => ['nullable', 'array'],
            'design.text_overrides.*' => ['nullable', 'string', 'max:400'],
            // Freeform drag-and-drop layer. Every property is validated so the
            // renderer never receives an unbounded or unknown element.
            'design.elements' => ['nullable', 'array', 'max:60'],
            'design.elements.*.id' => ['required', 'string', 'max:40'],
            'design.elements.*.type' => ['required', 'string', Rule::in(['text', 'image', 'shape', 'sticker'])],
            'design.elements.*.x' => ['required', 'numeric', 'min:-25', 'max:125'],
            'design.elements.*.y' => ['required', 'numeric', 'min:-25', 'max:125'],
            'design.elements.*.w' => ['required', 'numeric', 'min:1', 'max:150'],
            'design.elements.*.h' => ['required', 'numeric', 'min:1', 'max:150'],
            'design.elements.*.rotation' => ['nullable', 'numeric', 'min:-180', 'max:180'],
            'design.elements.*.opacity' => ['nullable', 'numeric', 'min:0', 'max:1'],
            'design.elements.*.locked' => ['nullable', 'boolean'],
            'design.elements.*.z' => ['nullable', 'integer', 'min:0', 'max:200'],
            'design.elements.*.text' => ['nullable', 'string', 'max:400'],
            'design.elements.*.font' => ['nullable', 'string', 'max:40'],
            'design.elements.*.font_size' => ['nullable', 'numeric', 'min:1', 'max:40'],
            'design.elements.*.color' => ['nullable', 'string', 'max:24'],
            'design.elements.*.fill' => ['nullable', 'string', 'max:24'],
            'design.elements.*.align' => ['nullable', 'string', 'in:left,center,right'],
            'design.elements.*.weight' => ['nullable', 'string', 'in:normal,bold'],
            'design.elements.*.italic' => ['nullable', 'boolean'],
            'design.elements.*.underline' => ['nullable', 'boolean'],
            'design.elements.*.image_fit' => ['nullable', 'string', Rule::in(['cover', 'contain', 'fill'])],
            'design.elements.*.letter_spacing' => ['nullable', 'numeric', 'min:-2', 'max:30'],
            'design.elements.*.radius' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'design.elements.*.border_width' => ['nullable', 'numeric', 'min:0', 'max:20'],
            'design.elements.*.src' => [
                'nullable',
                'string',
                'max:255',
                'starts_with:templates/,banners/',
                'not_regex:/\.\./',
            ],
            'design.elements.*.sticker' => ['nullable', 'string', 'max:8'],
            'design.elements.*.shape' => ['nullable', 'string', 'in:rectangle,circle,line,frame'],
        ];
    }

    private function createTemplate(User $user, array $data, ?array $design): Template
    {
        $name = $data['name'] ?? 'Customized template';

        return Template::create([
            'name' => $name,
            'slug' => Slug::unique('templates', $name),
            'scope' => TemplateScope::ORGANIZER->value,
            'owner_id' => $user->id,
            'theme_id' => $data['theme_id'] ?? null,
            'blocks' => $data['blocks'] ?? [],
            'design' => $design,
            'orientation' => $design['orientation'] ?? 'portrait',
            'photo_path' => $design['photo']['path'] ?? null,
            'is_active' => true,
        ]);
    }

    /** Write a new design onto the organizer's template, keeping its row. */
    private function applyDesign(Template $template, array $design, array $data = []): void
    {
        $template->update([
            'name' => $data['name'] ?? $template->name,
            'theme_id' => array_key_exists('theme_id', $data) ? $data['theme_id'] : $template->theme_id,
            'blocks' => $data['blocks'] ?? $template->blocks,
            'design' => $design,
            'orientation' => $design['orientation'],
            'photo_path' => $design['photo']['path'] ?? null,
        ]);

        $this->audit->log('template.updated', $template, [], ['name' => $template->name]);
    }

    /** Global presets are readable by everyone; own templates by their owner. */
    private function canUse(User $user, Template $template): bool
    {
        return $user->isAdmin()
            || $template->scope === TemplateScope::GLOBAL
            || (int) $template->owner_id === (int) $user->id;
    }

    /** Only the owner may edit or delete; admins may manage global presets. */
    private function canEdit(User $user, Template $template): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        return $template->scope === TemplateScope::ORGANIZER
            && (int) $template->owner_id === (int) $user->id;
    }

    private function canUseEvent(User $user, Event $event): bool
    {
        return $user->isAdmin() || (int) $event->organizer_id === (int) $user->id;
    }

    private function photoIsMissing(array $design): bool
    {
        return ! empty($design['photo']['path'])
            && ! Storage::disk('public')->exists($design['photo']['path']);
    }

    private function missingPhotoError()
    {
        return ApiResponse::error(
            'That photo is no longer available. Upload it again and save.',
            422,
            ['design.photo.path' => ['That photo is no longer available. Upload it again.']],
        );
    }

    /**
     * Fill the defaults the canvas relies on. The URL is always derived from the
     * stored path so the client can never inject an arbitrary image URL.
     */
    private function normalizeDesign(?array $design): ?array
    {
        if ($design === null) {
            return null;
        }

        $design['orientation'] = ($design['orientation'] ?? 'portrait') === 'landscape'
            ? 'landscape'
            : 'portrait';

        if (! empty($design['photo']['path'])) {
            $design['photo'] = [
                'path' => $design['photo']['path'],
                'url' => '/api/media/'.$design['photo']['path'],
                'fit' => ($design['photo']['fit'] ?? 'cover') === 'contain' ? 'contain' : 'cover',
                'position_x' => (float) ($design['photo']['position_x'] ?? 50),
                'position_y' => (float) ($design['photo']['position_y'] ?? 50),
                'zoom' => (float) ($design['photo']['zoom'] ?? 1),
                'opacity' => (float) ($design['photo']['opacity'] ?? 1),
            ];
        } else {
            $design['photo'] = null;
        }

        $design['elements'] = $this->normalizeElements($design['elements'] ?? []);
        $design['text_offsets'] = $this->normalizeTextOffsets($design['text_offsets'] ?? []);
        $design['photo_adjust'] = $this->normalizeOffsetRow($design['photo_adjust'] ?? null);
        $design['photo_as_background'] = $design['photo'] !== null
            && (bool) ($design['photo_as_background'] ?? false);
        $design['background_removed'] = (bool) ($design['background_removed'] ?? false);
        $design['hidden_text_fields'] = $this->normalizeHiddenTextFields(
            $design['hidden_text_fields'] ?? [],
        );
        $design['text_overrides'] = $this->normalizeTextOverrides(
            $design['text_overrides'] ?? [],
        );

        return $design;
    }

    /**
     * Store only known copy fields, clamped so a drag can never push text so
     * far off the canvas that a guest loses it.
     *
     * @return array<string, array{x: float, y: float, scale_x: float, scale_y: float}>
     */
    private function normalizeTextOffsets(mixed $offsets): array
    {
        if (! is_array($offsets)) {
            return [];
        }

        $clean = [];

        foreach (['subtitle', 'headline', 'meta', 'message', 'footer', 'deadline'] as $field) {
            $row = $offsets[$field] ?? null;

            if (! is_array($row)) {
                continue;
            }

            $clean[$field] = $this->normalizeOffsetRow($row);
        }

        return $clean;
    }

    /**
     * Keep only known copy fields, once each, in the order the client sent.
     *
     * @return array<int, string>
     */
    private function normalizeHiddenTextFields(mixed $fields): array
    {
        if (! is_array($fields)) {
            return [];
        }

        $allowed = ['subtitle', 'headline', 'meta', 'message', 'footer', 'deadline'];
        $clean = [];

        foreach ($fields as $field) {
            if (! is_string($field) || ! in_array($field, $allowed, true) || in_array($field, $clean, true)) {
                continue;
            }

            $clean[] = $field;
        }

        return $clean;
    }

    /**
     * Keep only known copy fields with non-empty text. Clearing a field removes
     * its override so the invitation falls back to the event's own details.
     *
     * @return array<string, string>
     */
    private function normalizeTextOverrides(mixed $overrides): array
    {
        if (! is_array($overrides)) {
            return [];
        }

        $clean = [];

        foreach (['subtitle', 'headline', 'meta', 'message', 'footer', 'deadline'] as $field) {
            $value = $overrides[$field] ?? null;

            if (! is_string($value) || trim($value) === '') {
                continue;
            }

            $clean[$field] = substr($value, 0, 400);
        }

        return $clean;
    }

    /**
     * One clamped drag/stretch offset, shared by the copy blocks and the main
     * photo so both behave the same way on the canvas.
     *
     * @return array{x: float, y: float, scale_x: float, scale_y: float}|null
     */
    private function normalizeOffsetRow(mixed $row): ?array
    {
        if (! is_array($row)) {
            return null;
        }

        $x = is_numeric($row['x'] ?? null) ? (float) $row['x'] : 0.0;
        $y = is_numeric($row['y'] ?? null) ? (float) $row['y'] : 0.0;
        $scaleX = is_numeric($row['scale_x'] ?? null) ? (float) $row['scale_x'] : 1.0;
        $scaleY = is_numeric($row['scale_y'] ?? null) ? (float) $row['scale_y'] : 1.0;

        return [
            'x' => round(max(-80, min(80, $x)), 2),
            'y' => round(max(-80, min(80, $y)), 2),
            'scale_x' => round(max(0.25, min(4, $scaleX)), 2),
            'scale_y' => round(max(0.25, min(4, $scaleY)), 2),
        ];
    }

    /**
     * Clean the freeform layer: known types only, clamped geometry, capped
     * count, and image URLs derived from the stored path (never client-provided
     * URLs), mirroring how the main photo is handled.
     *
     * @return array<int, array<string, mixed>>
     */
    private function normalizeElements(mixed $elements): array
    {
        if (! is_array($elements)) {
            return [];
        }

        $number = fn (mixed $value, float $min, float $max, float $fallback): float =>
            is_numeric($value) ? round(min($max, max($min, (float) $value)), 2) : $fallback;

        $clean = [];

        foreach (array_slice(array_values($elements), 0, 60) as $element) {
            if (! is_array($element) || ! in_array($element['type'] ?? null, ['text', 'image', 'shape', 'sticker'], true)) {
                continue;
            }

            $row = [
                'id' => substr((string) ($element['id'] ?? 'el-'.count($clean)), 0, 40),
                'type' => $element['type'],
                'x' => $number($element['x'] ?? 0, -25, 125, 10),
                'y' => $number($element['y'] ?? 0, -25, 125, 10),
                'w' => $number($element['w'] ?? 20, 1, 150, 30),
                'h' => $number($element['h'] ?? 10, 1, 150, 10),
                'rotation' => $number($element['rotation'] ?? 0, -180, 180, 0),
                'opacity' => $number($element['opacity'] ?? 1, 0, 1, 1),
                'locked' => (bool) ($element['locked'] ?? false),
                'z' => (int) $number($element['z'] ?? 1, 0, 200, 1),
            ];

            if ($element['type'] === 'text') {
                $row += [
                    'text' => substr((string) ($element['text'] ?? ''), 0, 400),
                    'font' => substr((string) ($element['font'] ?? 'classic-sans'), 0, 40),
                    'font_size' => $number($element['font_size'] ?? 4, 1, 40, 4),
                    'color' => substr((string) ($element['color'] ?? '#1B2A22'), 0, 24),
                    'align' => in_array($element['align'] ?? 'center', ['left', 'center', 'right'], true)
                        ? $element['align'] : 'center',
                    'weight' => ($element['weight'] ?? 'normal') === 'bold' ? 'bold' : 'normal',
                    'italic' => (bool) ($element['italic'] ?? false),
                    'underline' => (bool) ($element['underline'] ?? false),
                    'letter_spacing' => $number($element['letter_spacing'] ?? 0, -2, 30, 0),
                ];
            } elseif ($element['type'] === 'image') {
                $src = (string) ($element['src'] ?? '');

                if ($src === '' || ! preg_match('#^(templates|banners)/#', $src) || str_contains($src, '..')) {
                    continue;
                }

                $row += [
                    'src' => $src,
                    'url' => '/api/media/'.$src,
                    'radius' => $number($element['radius'] ?? 0, 0, 50, 0),
                    'image_fit' => in_array($element['image_fit'] ?? 'cover', ['cover', 'contain', 'fill'], true)
                        ? $element['image_fit'] : 'cover',
                ];
            } elseif ($element['type'] === 'shape') {
                $row += [
                    'shape' => in_array($element['shape'] ?? 'rectangle', ['rectangle', 'circle', 'line', 'frame'], true)
                        ? $element['shape'] : 'rectangle',
                    'fill' => substr((string) ($element['fill'] ?? '#C8A96A'), 0, 24),
                    'radius' => $number($element['radius'] ?? 0, 0, 50, 0),
                    'border_width' => $number($element['border_width'] ?? 0, 0, 20, 0),
                ];
            } else {
                $sticker = trim((string) ($element['sticker'] ?? ''));

                if ($sticker === '') {
                    continue;
                }

                $row += [
                    'sticker' => mb_substr($sticker, 0, 8),
                    'color' => substr((string) ($element['color'] ?? '#C8A96A'), 0, 24),
                ];
            }

            $clean[] = $row;
        }

        return $clean;
    }
}
