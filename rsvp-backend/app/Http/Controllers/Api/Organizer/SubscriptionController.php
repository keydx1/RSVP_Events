<?php

namespace App\Http\Controllers\Api\Organizer;

use App\Http\Controllers\Controller;
use App\Models\OrganizerApplication;
use App\Services\OrganizerRegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class SubscriptionController extends Controller
{
    public function __construct(private OrganizerRegistrationService $registrations) {}

    /** GET /api/organizer/subscription */
    public function show(Request $request)
    {
        $user = $request->user('sanctum');
        $application = OrganizerApplication::where('user_id', $user->id)
            ->whereIn('status', ['payment_pending', 'pending_review'])
            ->latest('id')
            ->first();

        return ApiResponse::data([
            'organizer' => $this->registrations->organizerStatus($user),
            'payment' => $this->registrations->paymentConfig(),
            'open_application' => $application ? [
                'application_token' => $application->application_token,
                'status' => $application->status,
                'is_renewal' => (bool) $application->is_renewal,
            ] : null,
        ]);
    }

    /** POST /api/organizer/subscription/renew — starts a new 30-day application. */
    public function renew(Request $request)
    {
        $user = $request->user('sanctum');

        $application = $this->registrations->createRenewal($user);

        $checkoutUrl = null;
        if ($this->registrations->shouldUseGateway()) {
            try {
                $checkoutUrl = $this->registrations->startCheckout($application);
            } catch (Throwable $e) {
                Log::warning('PayMongo renewal checkout could not be created; manual proof remains available.', [
                    'application_id' => $application->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return ApiResponse::created(
            $this->registrations->applicationPayload($application, $checkoutUrl),
            'Renewal started. Complete the GCash payment to extend access.',
        );
    }
}
