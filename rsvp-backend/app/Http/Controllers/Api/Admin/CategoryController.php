<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCategoryRequest;
use App\Http\Resources\EventCategoryResource;
use App\Models\EventCategory;
use App\Services\AuditService;
use App\Support\ApiResponse;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
//category controller
class CategoryController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/categories */
    public function index(Request $request)
    {
        $categories = EventCategory::withCount('events')
            ->when($request->filled('search'), fn ($q) => $q->where('name', 'like', '%'.$request->string('search').'%'))
            ->orderBy('sort_order')->orderBy('name')
            ->paginate(min((int) $request->integer('per_page', 50), 100));

        return ApiResponse::paginate($categories, EventCategoryResource::class);
    }

    /** POST /api/admin/categories */
    public function store(StoreCategoryRequest $request)
    {
        $data = $request->validated();
        $data['slug'] = $data['slug'] ?? Slug::unique('event_categories', $data['name']);

        $category = EventCategory::create($data);
        $this->audit->log('category.created', $category, [], ['name' => $category->name]);

        return ApiResponse::created(new EventCategoryResource($category), 'Category created.');
    }

    /** GET /api/admin/categories/{category} */
    public function show(EventCategory $category)
    {
        return ApiResponse::resource(new EventCategoryResource($category->loadCount('events')));
    }

    /** PUT /api/admin/categories/{category} */
    public function update(Request $request, EventCategory $category)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'slug' => ['sometimes', 'string', 'max:120', Rule::unique('event_categories', 'slug')->ignore($category->id)],
            'color' => ['nullable', 'string', 'max:20'],
            'icon' => ['nullable', 'string', 'max:60'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $old = $category->only(['name', 'color', 'icon', 'is_active']);
        $category->update($data);
        $this->audit->log('category.updated', $category, $old, $data);

        return ApiResponse::data(new EventCategoryResource($category->fresh()), 'Category updated.');
    }

    /** DELETE /api/admin/categories/{category} */
    public function destroy(EventCategory $category)
    {
        $this->audit->log('category.deleted', $category, ['name' => $category->name], []);
        $category->delete();

        return ApiResponse::message('Category deleted.');
    }
}
