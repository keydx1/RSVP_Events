<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\TemplateScope;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreThemeRequest;
use App\Http\Resources\ThemeResource;
use App\Models\Theme;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
//theme
class ThemeController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/themes — A7 */
    public function index(Request $request)
    {
        $themes = Theme::withCount('templates')
            ->when($request->filled('search'), fn ($q) => $q->where('name', 'like', '%'.$request->string('search').'%'))
            ->orderBy('name')
            ->paginate(min((int) $request->integer('per_page', 50), 100));

        return ApiResponse::paginate($themes, ThemeResource::class);
    }

    /** POST /api/admin/themes */
    public function store(StoreThemeRequest $request)
    {
        $data = $request->validated();
        $data['slug'] = $data['slug'] ?? Slug::unique('themes', $data['name']);
        $data['scope'] = $data['scope'] ?? TemplateScope::GLOBAL->value;
        $data['owner_id'] = null;

        $theme = Theme::create($data);
        $this->audit->log('theme.created', $theme, [], ['name' => $theme->name]);

        return ApiResponse::created(new ThemeResource($theme), 'Theme created.');
    }

    /** GET /api/admin/themes/{theme} */
    public function show(Theme $theme)
    {
        return ApiResponse::resource(new ThemeResource($theme->loadCount('templates')));
    }

    /** PUT /api/admin/themes/{theme} */
    public function update(Request $request, Theme $theme)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'slug' => ['sometimes', 'string', 'max:120', Rule::unique('themes', 'slug')->ignore($theme->id)],
            'colors' => ['nullable', 'array'],
            'fonts' => ['nullable', 'array'],
            'preview_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $old = $theme->only(['name', 'colors', 'fonts', 'is_active']);
        $theme->update($data);
        $this->audit->log('theme.updated', $theme, $old, $data);

        return ApiResponse::data(new ThemeResource($theme->fresh()), 'Theme updated.');
    }

    /** DELETE /api/admin/themes/{theme} */
    public function destroy(Theme $theme)
    {
        $this->audit->log('theme.deleted', $theme, ['name' => $theme->name], []);
        $theme->delete();

        return ApiResponse::message('Theme deleted.');
    }
}
