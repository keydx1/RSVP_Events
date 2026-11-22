<?php

namespace App\Http\Controllers\Api;

use App\Enums\RoleName;
use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Http\Requests\VerifyResetCodeRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditService;
use App\Services\OrganizerRegistrationService;
use App\Services\PasswordResetCodeService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private AuditService $audit,
        private OrganizerRegistrationService $organizerRegistrations,
        private PasswordResetCodeService $passwordResetCodes,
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
                'email' => ['Incorrect email or password.'],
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

    /** POST /api/forgot-password — emails a 6-digit code when the account exists. */
    public function forgotPassword(ForgotPasswordRequest $request)
    {
        $this->passwordResetCodes->send($request->validated('email'));

        // The same answer for every address, so the endpoint cannot enumerate users.
        return ApiResponse::message('If that address exists, a 6-digit reset code is on its way.');
    }

    /** POST /api/verify-reset-code — checks the code before the password step. */
    public function verifyResetCode(VerifyResetCodeRequest $request)
    {
        $this->passwordResetCodes->verify(
            $request->validated('email'),
            $request->validated('code'),
        );

        return ApiResponse::message('Code verified. Choose a new password.');
    }

    /** POST /api/reset-password — consumes the code and sets the new password. */
    public function resetPassword(ResetPasswordRequest $request)
    {
        $this->passwordResetCodes->reset(
            $request->validated('email'),
            $request->validated('code'),
            $request->validated('password'),
        );

        return ApiResponse::message('Password updated. Please sign in.');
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
