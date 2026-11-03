<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

/**
 * §4.4 / §8.1 — 5 attempts per minute per email + IP, only failed attempts counted,
 * answered with HTTP 429 and a Retry-After header the UI turns into a countdown.
 */
class ThrottleLogin
{
    public const MAX_ATTEMPTS = 5;

    public const DECAY_SECONDS = 60;

    public function handle(Request $request, Closure $next): Response
    {
        $key = $this->key($request);

        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($key);

            return ApiResponse::error(
                "Too many login attempts. Please try again in {$seconds} seconds.",
                429
            )->header('Retry-After', (string) $seconds);
        }

        $response = $next($request);

        // Only a rejected credential counts against the limit; a success clears it.
        if (in_array($response->getStatusCode(), [422, 401], true)) {
            RateLimiter::hit($key, self::DECAY_SECONDS);
        } elseif ($response->getStatusCode() < 400) {
            RateLimiter::clear($key);
        }

        return $response;
    }

    public static function key(Request $request): string
    {
        $email = strtolower(trim((string) $request->input('email')));

        return 'login:'.sha1($email.'|'.$request->ip());
    }
}
