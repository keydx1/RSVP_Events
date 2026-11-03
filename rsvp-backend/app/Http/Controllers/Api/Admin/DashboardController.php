//dashboard rsvp controller

<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Services\ReportService;
use App\Support\ApiResponse;

class DashboardController extends Controller
{
    public function __construct(private ReportService $reports) {}

    /** GET /api/admin/dashboard/stats — A2 */
    public function stats()
    {
        return ApiResponse::data([
            'overview' => $this->reports->adminOverview(),
            'announcements' => Announcement::with('author')->active()
                ->latest('published_at')->limit(5)->get(),
        ]);
    }
}
