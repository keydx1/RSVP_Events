<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\TemplateScope;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTemplateRequest;
use App\Http\Resources\TemplateResource;
use App\Models\Template;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
//template
class TemplateController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/templates — A8 */
    public function index(Request $request)
    {
        $templates = Template::with('theme')
            ->when($request->filled('search'), fn ($q) => $q->where('name', 'like', '%'.$request->string('search').'%'))
            ->orderBy('name')
            ->paginate(min((int) $request->integer('per_page', 50), 100));

        return ApiResponse::paginate($templates, TemplateResource::class);
    }

    /** POST /api/admin/templates */
    public function store(StoreTemplateRequest $request)
    {
        $data = $request->validated();
        $data['slug'] = $data['slug'] ?? Slug::unique('templates', $data['name']);
        $data['scope'] = $data['scope'] ?? TemplateScope::GLOBAL->value;
        $data['owner_id'] = null;
        $data['blocks'] = $data['blocks'] ?? [];

        $template = Template::create($data);
        $this->audit->log('template.created', $template, [], ['name' => $template->name]);

        return ApiResponse::created(new TemplateResource($template->load('theme')), 'Template created.');
    }

    /** GET /api/admin/templates/{template} */
    public function show(Template $template)
    {
        return ApiResponse::resource(new TemplateResource($template->load('theme')));
    }

    /** PUT /api/admin/templates/{template} */
    public function update(Request $request, Template $template)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'slug' => ['sometimes', 'string', 'max:120', Rule::unique('templates', 'slug')->ignore($template->id)],
            'theme_id' => ['nullable', 'exists:themes,id'],
            'blocks' => ['nullable', 'array'],
            'thumbnail_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $old = $template->only(['name', 'blocks', 'theme_id', 'is_active']);
        $template->update($data);
        $this->audit->log('template.updated', $template, $old, $data);

        return ApiResponse::data(new TemplateResource($template->fresh('theme')), 'Template updated.');
    }

    /** DELETE /api/admin/templates/{template} */
    public function destroy(Template $template)
    {
        $this->audit->log('template.deleted', $template, ['name' => $template->name], []);
        $template->delete();

        return ApiResponse::message('Template deleted.');
    }
}
