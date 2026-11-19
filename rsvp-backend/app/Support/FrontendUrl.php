<?php

namespace App\Support;

/**
 * Guest-facing links point at the SPA, not the API.
 *
 * `url()` resolves against APP_URL, which is the Laravel host (127.0.0.1:8000 in
 * development). That host has no /guest routes, so links built with it 404 in a
 * browser. These helpers use FRONTEND_URL (the Vite origin locally) instead.
 */
class FrontendUrl
{
    public static function to(string $path): string
    {
        $base = rtrim((string) config('app.frontend_url'), '/');

        return $base.'/'.ltrim($path, '/');
    }

    /** A guest's personal invitation page. */
    public static function invitation(string $token): string
    {
        return self::to("/guest/{$token}/invitation");
    }

    /** The shareable public event page. */
    public static function publicEvent(string $slug): string
    {
        return self::to("/guest/public/{$slug}");
    }
}
