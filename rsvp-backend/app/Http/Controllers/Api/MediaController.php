<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Storage;

/**
 * Streams uploaded template photos and event banners.
 *
 * Uploads live on the `public` disk, but the app must not depend on
 * `php artisan storage:link` having been run (and the frontend's dev proxy only
 * forwards /api). Serving them through this endpoint keeps invitation photos
 * loading on every setup. Only the templates/ and banners/ prefixes are
 * exposed, and no SVG is accepted on upload, so nothing executable can be
 * served from here.
 */
class MediaController extends Controller
{
    public function __invoke(string $path)
    {
        abort_unless(
            str_starts_with($path, 'templates/') || str_starts_with($path, 'banners/'),
            404,
        );
        abort_if(str_contains($path, '..'), 404);

        $disk = Storage::disk('public');
        abort_unless($disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Cache-Control' => 'public, max-age=86400',
            // The designer exports the canvas with html-to-image, which fetches
            // each <img> to inline it. A public image can be read cross-origin.
            'Access-Control-Allow-Origin' => '*',
        ]);
    }
}
