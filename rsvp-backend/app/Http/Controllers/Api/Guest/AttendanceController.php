<?php

namespace App\Http\Controllers\Api\Guest;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubmitAttendanceRequest;
use App\Http\Resources\AttendanceResponseResource;
use App\Models\Event;
use App\Models\Guest;
use App\Services\AttendanceService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * Attendance confirmation from a generated link (no account required).
 *
 * Two entry points share one service: the personal guest token, and the public
 * share link an organizer can post anywhere. Both resolve to an event, so the
 * response is stored against that event and the template it is displaying.
 */
class AttendanceController extends Controller
{
    public function __construct(private AttendanceService $attendance) {}

    /** POST /api/invitations/{token}/attendance */
    public function store(SubmitAttendanceRequest $request, string $token): JsonResponse
    {
        $guest = Guest::where('invitation_token', $token)->first();
        abort_if(! $guest, 404, 'Invitation not found.');

        $response = $this->attendance->record($guest->event, $request->validated(), $guest);

        return $this->respond($response, $response->wasRecentlyCreated);
    }

    /** POST /api/events/{slug}/public/attendance */
    public function storePublic(SubmitAttendanceRequest $request, string $slug): JsonResponse
    {
        $event = Event::where('slug', $slug)->first();
        abort_if(! $event, 404, 'Event not found.');

        $response = $this->attendance->record($event, $request->validated());

        return $this->respond($response, $response->wasRecentlyCreated);
    }

    private function respond($response, bool $created): JsonResponse
    {
        return ApiResponse::data(
            (new AttendanceResponseResource($response))->resolve(),
            $created ? 'Your attendance has been recorded.' : 'Your attendance has been updated.',
            201,
        );
    }
}
