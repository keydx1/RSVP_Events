<?php

namespace App\Http\Controllers\Api;

use App\Enums\OrganizerApplicationStatus;
use App\Enums\RoleName;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMyOrganizerApplicationRequest;
use App\Http\Requests\StoreOrganizerApplicationRequest;
use App\Http\Requests\UploadOrganizerProofRequest;
use App\Models\OrganizerApplication;
use App\Services\OrganizerRegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrganizerRegistrationController extends Controller
{
    public function __construct(private OrganizerRegistrationService $registrations) {}

    /** POST /api/organizer-applications — public, creates a guest + application. */
    public function store(StoreOrganizerApplicationRequest $request)
    {
        $application = $this->registrations->create($request->validated());

        $checkoutUrl = $this->maybeCheckout($application);

        return ApiResponse::created(
            $this->registrations->applicationPayload($application, $checkoutUrl),
            'Application submitted. Please complete the payment.',
        );
    }

    /**
     * POST /api/organizer-applications/mine — a signed-in guest applies with
     * the account they already have, so the email is never asked again.
     */
    public function storeForUser(StoreMyOrganizerApplicationRequest $request)
    {
        $user = $request->user('sanctum');

        if ($user->roleName() !== RoleName::GUEST->value) {
            return ApiResponse::error(
                'This account already has an organizer area. Use renewal to extend it.',
                422,
            );
        }

        $application = $this->registrations->create($request->validated(), $user);

        $checkoutUrl = $this->maybeCheckout($application);

        return ApiResponse::created(
            $this->registrations->applicationPayload($application, $checkoutUrl),
            'Application submitted. Please complete the payment.',
        );
    }

    /** GET /api/organizer-applications/{token}/status — token is the credential. */
    public function status(string $token)
    {
        $application = OrganizerApplication::with('user')
            ->where('application_token', $token)
            ->first();

        if (! $application) {
            return ApiResponse::error('Application not found.', 404);
        }

        return ApiResponse::data($this->registrations->statusPayload($application));
    }

    /** GET /api/organizer-applications/status — signed-in fallback for the pending page. */
    public function myStatus(Request $request)
    {
        $user = $request->user('sanctum');

        $application = OrganizerApplication::with('user')
            ->where('user_id', $user->id)
            ->latest('id')
            ->first();

        if (! $application) {
            return ApiResponse::data([
                'application_token' => null,
                'status' => 'none',
                'status_label' => null,
                'rejection_reason' => null,
                'payment' => $this->registrations->paymentConfig(),
                'organizer_until' => $user->organizer_until?->toIso8601String(),
            ]);
        }

        return ApiResponse::data($this->registrations->statusPayload($application));
    }

    /** POST /api/organizer-applications/{token}/proof — GCash receipt upload. */
    public function uploadProof(UploadOrganizerProofRequest $request, string $token)
    {
        $application = OrganizerApplication::where('application_token', $token)->first();

        if (! $application) {
            return ApiResponse::error('Application not found.', 404);
        }

        $application = $this->registrations->uploadProof(
            $application,
            $request->validated(),
            $request->file('proof'),
        );

        // The receipt is verified, so this is the first point where the
        // applicant gets a session: the account is signed in only once the
        // payment has activated organizer access.
        if (! $request->user('sanctum')) {
            Auth::login($application->user);

            if ($request->hasSession()) {
                $request->session()->regenerate();
            }
        }

        return ApiResponse::data(
            $this->registrations->statusPayload($application->load('user')),
            'Payment received. Your organizer access is now active.'
        );
    }

    /** POST /api/organizer-applications/{token}/checkout — start PayMongo checkout. */
    public function checkout(string $token)
    {
        $application = OrganizerApplication::where('application_token', $token)->first();

        if (! $application) {
            return ApiResponse::error('Application not found.', 404);
        }

        if ($application->status !== OrganizerApplicationStatus::PAYMENT_PENDING->value) {
            return ApiResponse::error('This application is not waiting for a payment.', 422);
        }

        if (! $this->registrations->shouldUseGateway()) {
            return ApiResponse::error('Automatic GCash checkout is not enabled. Upload a GCash receipt instead.', 422);
        }

        try {
            $checkoutUrl = $this->registrations->startCheckout($application);
        } catch (Throwable $e) {
            report($e);

            return ApiResponse::error('We could not start the GCash checkout. Please upload a receipt instead.', 422);
        }

        return ApiResponse::data(['checkout_url' => $checkoutUrl], 'Checkout created.');
    }

    private function maybeCheckout(OrganizerApplication $application): ?string
    {
        if (! $this->registrations->shouldUseGateway()) {
            return null;
        }

        try {
            return $this->registrations->startCheckout($application);
        } catch (Throwable $e) {
            Log::warning('PayMongo checkout could not be created; manual proof remains available.', [
                'application_id' => $application->id,
                'error' => $e->getMessage(),
            ]);

            return null;
        }
    }
}
