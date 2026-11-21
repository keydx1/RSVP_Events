<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Baseline security headers on every response.
 *
 * These are the protections a browser needs regardless of which screen is
 * served: no MIME sniffing (an uploaded image can never become a script), no
 * framing (clickjacking), no referrer leak of invitation tokens, and no silent
 * access to camera/microphone/geolocation. HSTS is added only when the request
 * already arrived over HTTPS in production, so local HTTP development is never
 * pinned to HTTPS by the browser.
 *
 * A Content-Security-Policy is deliberately not set here: the app relies on
 * Vite's hashed chunks, Google Fonts and a small inline no-flash theme script,
 * and a policy strict enough to matter needs a nonce pipeline first.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        );
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');

        if ($request->isSecure() && app()->environment('production')) {
            $response->headers->set(
                'Strict-Transport-Security',
                'max-age=31536000; includeSubDomains',
            );
        }

        return $response;
    }
}
