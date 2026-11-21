<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

/**
 * §4.4 / §8.1 — login throttling.
 *
 * Two buckets are checked so neither single-account nor spray attacks get a
 * free run:
 *  - 5 failed attempts per email + IP, then an hour locked out (one account),
 *  - 30 failed attempts per IP per minute (many accounts, one source).
 *
 * Only failed attempts count, a successful sign-in clears both, and the 429
 * carries a Retry-After header the UI turns into a countdown. The IP bucket
 * expires quickly on purpose: one shared network must not be locked out for an
 * hour because of a neighbour's failed attempts.
 */
class ThrottleLogin
{
    public const MAX_ATTEMPTS = 5;

    public const IP_MAX_ATTEMPTS = 30;

    /** Five failed attempts cost the account a full hour. */
    public const DECAY_SECONDS = 3600;

    /** The per-IP spray bucket keeps its short window. */
    public const IP_DECAY_SECONDS = 60;

    public function handle(Request $request, Closure $next): Response
    {
        $key = $this->key($request);
        $ipKey = $this->ipKey($request);

        if (
            RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)
            || RateLimiter::tooManyAttempts($ipKey, self::IP_MAX_ATTEMPTS)
        ) {
            $seconds = max(
                RateLimiter::availableIn($key),
                RateLimiter::availableIn($ipKey),
                1,
            );

            $minutes = (int) ceil($seconds / 60);
            $wait = $minutes >= 2 ? "{$minutes} minutes" : '1 minute';
            $message = $seconds >= 60
                ? "Too many login attempts. Please try again in {$wait}."
                : "Too many login attempts. Please try again in {$seconds} seconds.";

            return ApiResponse::error($message, 429)
                ->header('Retry-After', (string) $seconds);
        }

        $response = $next($request);

        // Only a rejected credential counts against the limit; a success clears it.
        if (in_array($response->getStatusCode(), [422, 401], true)) {
            RateLimiter::hit($key, self::DECAY_SECONDS);
            RateLimiter::hit($ipKey, self::IP_DECAY_SECONDS);
        } elseif ($response->getStatusCode() < 400) {
            RateLimiter::clear($key);
            RateLimiter::clear($ipKey);
        }

        return $response;
    }

    public static function key(Request $request): string
    {
        $email = strtolower(trim((string) $request->input('email')));

        return 'login:'.sha1($email.'|'.$request->ip());
    }

    public static function ipKey(Request $request): string
    {
        return 'login-ip:'.sha1((string) $request->ip());
    }
}
