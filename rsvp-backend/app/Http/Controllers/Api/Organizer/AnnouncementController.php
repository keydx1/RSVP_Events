<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Resources\AnnouncementResource;
use App\Models\Announcement;
use App\Support\ApiResponse;

class AnnouncementController extends Controller
{
    /**
     * GET /api/organizer/announcements — the organizer header bell.
     *
     * Only broadcasts still inside their publish window and addressed to
     * organizers (or to everyone) are returned; admin/guest-only notes never
     * reach this feed.
     */
    public function index()
    {
        $items = Announcement::query()
            ->active()
            ->whereIn('audience', ['all', 'organizer'])
            ->orderByDesc('published_at')
            ->limit(20)
            ->get();

        return ApiResponse::data(AnnouncementResource::collection($items)->resolve());
    }
}
