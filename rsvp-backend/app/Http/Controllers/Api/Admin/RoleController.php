<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\PermissionName;
use App\Http\Controllers\Controller;
use App\Http\Resources\RoleResource;
use App\Models\Role;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
//roles
class RoleController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /**
     * GET /api/admin/roles — every role with its permission matrix, plus the
     * full catalog in `meta.catalog` so the UI never hard-codes labels.
     */
    public function index()
    {
        $roles = Role::with('permissions')->withCount('users')->orderBy('id')->get();

        return ApiResponse::data(
            RoleResource::collection($roles)->resolve(),
            null,
            200,
            ['catalog' => PermissionName::catalog()]
        );
    }

    /** PUT /api/admin/roles/{role}/permissions — replace one role's matrix. */
    public function updatePermissions(Request $request, Role $role)
    {
        if ($role->isProtected()) {
            return ApiResponse::error('The administrator role always keeps every permission.', 422);
        }

        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', 'distinct', Rule::in(PermissionName::values())],
        ]);

        $old = $role->permissionNames();
        $role->syncPermissions($data['permissions']);

        $this->audit->log('role.permissions_updated', $role, ['permissions' => $old], ['permissions' => $role->permissionNames()]);

        return ApiResponse::resource(
            new RoleResource($role->fresh()->load('permissions')->loadCount('users')),
            'Permissions updated.'
        );
    }
}
