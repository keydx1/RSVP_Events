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
 *  - 5 failed attempts per email + IP per minute (one account),
 *  - 30 failed attempts per IP per minute (many accounts, one source).
 *
 * Only failed attempts count, a successful sign-in clears both, and the 429
 * carries a Retry-After header the UI turns into a countdown.
 */
class ThrottleLogin
{
    public const MAX_ATTEMPTS = 5;

    public const IP_MAX_ATTEMPTS = 30;

    public const DECAY_SECONDS = 60;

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

            return ApiResponse::error(
                "Too many login attempts. Please try again in {$seconds} seconds.",
                429
            )->header('Retry-After', (string) $seconds);
        }

        $response = $next($request);

        // Only a rejected credential counts against the limit; a success clears it.
        if (in_array($response->getStatusCode(), [422, 401], true)) {
            RateLimiter::hit($key, self::DECAY_SECONDS);
            RateLimiter::hit($ipKey, self::DECAY_SECONDS);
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
