<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceResponseResource;
use App\Models\Event;
use App\Services\AttendanceService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * Read-only attendance responses for one event, split into the two tables the
 * organizer dashboard shows. Ownership is enforced by the `event.owner`
 * middleware on the route group, and the permission by the route.
 */
class AttendanceResponseController extends Controller
{
    public function __construct(private AttendanceService $attendance) {}

    /** GET /api/organizer/events/{event}/attendance */
    public function index(Event $event): JsonResponse
    {
        $overview = $this->attendance->overview($event);

        return ApiResponse::data([
            'summary' => $overview['summary'],
            'attending' => AttendanceResponseResource::collection($overview['attending'])->resolve(),
            'not_attending' => AttendanceResponseResource::collection($overview['not_attending'])->resolve(),
        ]);
    }
}
