<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\RejectOrganizerApplicationRequest;
use App\Http\Resources\OrganizerApplicationResource;
use App\Models\OrganizerApplication;
use App\Services\OrganizerRegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrganizerApplicationController extends Controller
{
    public function __construct(private OrganizerRegistrationService $registrations) {}

    /** GET /api/admin/organizer-applications */
    public function index(Request $request)
    {
        $query = OrganizerApplication::with(['user', 'reviewer'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->string('search');
                $q->where(fn ($w) => $w->where('full_name', 'like', "%{$s}%")
                    ->orWhere('email', 'like', "%{$s}%")
                    ->orWhere('gcash_reference', 'like', "%{$s}%"));
            })
            ->latest('id');

        $applications = $query->paginate(min((int) $request->integer('per_page', 20), 100));

        $counts = OrganizerApplication::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return ApiResponse::paginate($applications, OrganizerApplicationResource::class, null, $counts->all());
    }

    /** PATCH /api/admin/organizer-applications/{application}/approve */
    public function approve(Request $request, OrganizerApplication $application)
    {
        $this->registrations->approve($application, $request->user('sanctum'));

        return ApiResponse::data(
            new OrganizerApplicationResource($application->fresh(['user', 'reviewer'])),
            'Organizer access activated.',
        );
    }

    /** PATCH /api/admin/organizer-applications/{application}/reject */
    public function reject(RejectOrganizerApplicationRequest $request, OrganizerApplication $application)
    {
        $this->registrations->reject($application, $request->user('sanctum'), $request->validated('reason'));

        return ApiResponse::data(
            new OrganizerApplicationResource($application->fresh(['user', 'reviewer'])),
            'Application rejected.',
        );
    }

    /** PATCH /api/admin/organizer-applications/{application}/release-reference */
    public function releaseReference(OrganizerApplication $application)
    {
        $this->registrations->releaseReference($application);

        return ApiResponse::data(
            new OrganizerApplicationResource($application->fresh(['user', 'reviewer'])),
            'GCash reference released.',
        );
    }

    /** DELETE /api/admin/organizer-applications/{application} */
    public function destroy(OrganizerApplication $application)
    {
        $this->registrations->delete($application);

        return ApiResponse::message('Application deleted.');
    }

    /** GET /api/admin/organizer-applications/{application}/proof — private receipt preview. */
    public function proof(OrganizerApplication $application): StreamedResponse
    {
        abort_unless($application->proof_path && Storage::disk('local')->exists($application->proof_path), 404);

        return Storage::disk('local')->response($application->proof_path);
    }

    /** GET /api/admin/organizer-applications/{application}/valid-id — private ID preview. */
    public function validId(OrganizerApplication $application): StreamedResponse
    {
        abort_unless($application->valid_id_path && Storage::disk('local')->exists($application->valid_id_path), 404);

        return Storage::disk('local')->response($application->valid_id_path);
    }
}
