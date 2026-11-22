<?php

namespace App\Services;

use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Emails a short-lived 6-digit code and only lets that code change the
 * password. The code is stored hashed, expires after ten minutes, tolerates
 * five wrong guesses and is single-use.
 */
class PasswordResetCodeService
{
    public const EXPIRES_MINUTES = 10;
    public const MAX_ATTEMPTS = 5;

    private const CODE_LENGTH = 6;
    private const RESEND_COOLDOWN_SECONDS = 60;

    public function __construct(private AuditService $audit) {}

    public function send(string $email): void
    {
        $email = $this->normalise($email);
        $user = User::where('email', $email)->first();

        // The caller returns the same message either way, so an unknown address
        // cannot be used to enumerate accounts.
        if (! $user || Cache::has($this->cooldownKey($email))) {
            return;
        }

        $code = str_pad((string) random_int(0, 999999), self::CODE_LENGTH, '0', STR_PAD_LEFT);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            ['token' => Hash::make($code), 'created_at' => now()],
        );

        Cache::put($this->cooldownKey($email), true, self::RESEND_COOLDOWN_SECONDS);
        Cache::forget($this->attemptsKey($email));

        try {
            Mail::to($email)->send(new PasswordResetCodeMail($code, $user->name));
        } catch (Throwable $error) {
            // A mail outage must not become an account-existence oracle.
            report($error);
            Log::warning('Password reset code email could not be sent.', ['email' => $email]);
        }
    }

    /** Validate a code without consuming it, so the UI can show the password step. */
    public function verify(string $email, string $code): void
    {
        $email = $this->normalise($email);

        $this->assertCode($email, trim($code));

        Cache::forget($this->attemptsKey($email));
    }

    /** Consume a valid code and replace the password. */
    public function reset(string $email, string $code, string $password): void
    {
        $email = $this->normalise($email);

        $this->assertCode($email, trim($code));

        $user = User::where('email', $email)->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'code' => ['That code is invalid or has expired.'],
            ]);
        }

        DB::transaction(function () use ($user, $email, $password) {
            $user->forceFill(['password' => Hash::make($password)])->save();

            DB::table('password_reset_tokens')->where('email', $email)->delete();
            // Every other device loses its session, like a password change should.
            DB::table('sessions')->where('user_id', $user->id)->delete();
        });

        Cache::forget($this->attemptsKey($email));
        Cache::forget($this->cooldownKey($email));

        $this->audit->log('auth.password_reset', $user);
    }

    private function assertCode(string $email, string $code): void
    {
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        $valid = $record
            && ! $this->expired($record->created_at)
            && Hash::check($code, (string) $record->token);

        if ($valid) {
            return;
        }

        $this->failCode($email);
    }

    private function failCode(string $email): never
    {
        $key = $this->attemptsKey($email);

        Cache::add($key, 0, self::EXPIRES_MINUTES * 60);
        $attempts = (int) Cache::increment($key);

        if ($attempts >= self::MAX_ATTEMPTS) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();

            throw ValidationException::withMessages([
                'code' => ['Too many incorrect codes. Request a new code.'],
            ]);
        }

        throw ValidationException::withMessages([
            'code' => ['That code is invalid or has expired.'],
        ]);
    }

    private function expired(?string $createdAt): bool
    {
        return ! $createdAt || Carbon::parse($createdAt)->lt(now()->subMinutes(self::EXPIRES_MINUTES));
    }

    private function normalise(string $email): string
    {
        return strtolower(trim($email));
    }

    private function cooldownKey(string $email): string
    {
        return 'password-reset:cooldown:'.$email;
    }

    private function attemptsKey(string $email): string
    {
        return 'password-reset:attempts:'.$email;
    }
}
