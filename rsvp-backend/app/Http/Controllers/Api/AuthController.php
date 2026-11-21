<?php

namespace App\Http\Controllers\Api;

use App\Enums\RoleName;
use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditService;
use App\Services\OrganizerRegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private AuditService $audit,
        private OrganizerRegistrationService $organizerRegistrations,
    ) {}

    /**
     * POST /api/register — gmail + strong password. Self-service sign-ups are
     * always guests: the role is never read from the request. Organizer and
     * admin accounts are created by an admin via the /api/admin/users endpoint.
     */
    public function register(RegisterRequest $request)
    {
        $role = Role::where('name', RoleName::GUEST->value)->firstOrFail();

        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'password' => Hash::make($request->validated('password')),
            'role_id' => $role->id,
            'status' => 'active',
        ]);

        Auth::login($user);
        $request->session()->regenerate();
        $user->update(['last_login_at' => now()]);

        $this->audit->log('auth.register', $user, [], ['email' => $user->email]);

        return ApiResponse::created($this->sessionPayload($user), 'Account created.');
    }

    /**
     * POST /api/login — email + password only, NO role field (§8.1).
     */
    public function login(LoginRequest $request)
    {
        $user = User::where('email', $request->validated('email'))->first();

        // Anti-enumeration: one generic message for both wrong email and wrong password.
        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if (! $user->isActive()) {
            return ApiResponse::error('Your account has been suspended.', 403);
        }

        Auth::login($user, (bool) $request->boolean('remember'));
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();

        $this->audit->log('auth.login', $user);

        return ApiResponse::data($this->sessionPayload($user), 'Signed in.');
    }

    /** POST /api/logout */
    public function logout(Request $request)
    {
        $user = $request->user('sanctum');
        $this->audit->log('auth.logout', $user);

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        // Drop every resolved guard instance so nothing keeps the old identity cached.
        Auth::forgetGuards();

        return ApiResponse::message('Signed out.');
    }

    /** GET /api/user */
    public function user(Request $request)
    {
        $user = $request->user('sanctum');

        return ApiResponse::data([
            'user' => (new UserResource($user->load('role')))->resolve(),
            'role' => ['name' => $user->roleName()],
            'permissions' => $user->permissionNames(),
            'organizer' => $this->organizerRegistrations->organizerStatus($user),
        ]);
    }

    /** POST /api/forgot-password */
    public function forgotPassword(ForgotPasswordRequest $request)
    {
        $status = Password::sendResetLink($request->only('email'));

        // Never reveal whether the address exists.
        return ApiResponse::message(__($status));
    }

    /** POST /api/reset-password */
    public function resetPassword(ResetPasswordRequest $request)
    {
        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => Hash::make($password)])->save();
                // Invalidate every other device (§8.5).
                DB::table('sessions')->where('user_id', $user->id)->delete();
                $this->audit->log('auth.password_reset', $user);
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => [__($status)]]);
        }

        return ApiResponse::message(__($status));
    }

    private function sessionPayload(User $user): array
    {
        $user->load('role');

        return [
            'user' => (new UserResource($user))->resolve(),
            'role' => ['name' => $user->roleName()],
            'permissions' => $user->permissionNames(),
            'organizer' => $this->organizerRegistrations->organizerStatus($user),
        ];
    }
}
