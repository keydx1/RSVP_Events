<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
//usercontroller
class UserController extends Controller
{
    public function __construct(private AuditService $audit) {}

    /** GET /api/admin/users — A3 */
    public function index(Request $request)
    {
        $users = User::with('role')
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->string('search');
                $q->where(fn ($w) => $w->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%"));
            })
            ->when($request->filled('role'), fn ($q) => $q->whereHas('role', fn ($r) => $r->where('name', $request->string('role'))))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->integer('per_page', 20), 100));

        return ApiResponse::paginate($users, UserResource::class);
    }

    /** POST /api/admin/users — A4 */
    public function store(StoreUserRequest $request)
    {
        $role = Role::where('name', $request->validated('role'))->firstOrFail();

        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'password' => Hash::make($request->validated('password')),
            'role_id' => $role->id,
            'phone' => $request->validated('phone'),
            'status' => $request->validated('status') ?? 'active',
            'email_verified_at' => now(),
        ]);

        $this->audit->log('user.created', $user, [], ['email' => $user->email, 'role' => $role->name]);

        return ApiResponse::created(new UserResource($user->load('role')), 'User created.');
    }

    /** GET /api/admin/users/{user} */
    public function show(User $user)
    {
        return ApiResponse::resource(new UserResource($user->load('role')));
    }

    /** PUT /api/admin/users/{user} — A4 (gmail + strong password enforced) */
    public function update(UpdateUserRequest $request, User $user)
    {
        $old = $user->only(['name', 'email', 'status', 'role_id']);

        if ($request->filled('role')) {
            $user->role_id = Role::where('name', $request->validated('role'))->firstOrFail()->id;
        }

        if ($request->filled('name')) {
            $user->name = $request->validated('name');
        }
        if ($request->filled('email')) {
            $user->email = $request->validated('email');
        }
        if ($request->has('phone')) {
            $user->phone = $request->validated('phone');
        }
        if ($request->filled('status')) {
            $user->status = $request->validated('status');
        }
        if ($request->filled('password')) {
            $user->password = Hash::make($request->validated('password'));
        }

        $user->save();

        $this->audit->log('user.updated', $user, $old, $user->only(['name', 'email', 'status', 'role_id']));

        return ApiResponse::data(new UserResource($user->fresh('role')), 'User updated.');
    }

    /** DELETE /api/admin/users/{user} */
    public function destroy(Request $request, User $user)
    {
        if ($request->user('sanctum')->id === $user->id) {
            return ApiResponse::error('You cannot delete your own account.', 422);
        }

        $this->audit->log('user.deleted', $user, ['email' => $user->email], []);
        $user->delete();

        return ApiResponse::message('User deleted.');
    }

    /** PATCH /api/admin/users/{user}/role — A4 */
    public function updateRole(Request $request, User $user)
    {
        $data = $request->validate([
            'role' => ['required', Rule::in(['admin', 'organizer', 'guest'])],
        ]);

        $old = $user->roleName();
        $user->role_id = Role::where('name', $data['role'])->firstOrFail()->id;
        $user->save();

        $this->audit->log('user.role_changed', $user, ['role' => $old], ['role' => $data['role']]);

        return ApiResponse::data(new UserResource($user->fresh('role')), 'Role updated.');
    }
}
