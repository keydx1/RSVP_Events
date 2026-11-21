<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OrganizerRegistrationService;
use App\Services\Payments\PayMongoClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentWebhookController extends Controller
{
    public function __invoke(
        Request $request,
        PayMongoClient $paymongo,
        OrganizerRegistrationService $registrations,
    ): JsonResponse {
        // Signature is checked against the raw body before anything is trusted.
        $paymongo->assertValidSignature($request);

        $event = (array) $request->input('data.attributes', []);
        $type = (string) ($event['type'] ?? '');

        if (! in_array($type, ['payment.paid', 'checkout_session.payment.paid'], true)) {
            return response()->json(['received' => true]);
        }

        $isLive = (bool) ($event['livemode'] ?? false);

        // Never mix test and live events.
        if ($isLive !== $paymongo->isLiveMode()) {
            return response()->json(['received' => true]);
        }

        $resource = (array) ($event['data'] ?? []);
        $attributes = (array) ($resource['attributes'] ?? []);

        $token = $this->findScalar($resource, 'application_token');
        $providerPaymentId = $this->providerPaymentId($resource, $attributes);
        $amount = $this->providerAmount($attributes, $resource);
        $currency = $this->providerCurrency($attributes, $resource);

        if (! $token || ! $providerPaymentId || $amount === null || $currency === null) {
            return response()->json(['received' => true]);
        }

        $registrations->recordGatewayPayment(
            (string) $token,
            (string) $providerPaymentId,
            $amount,
            (string) $currency,
            $event,
        );

        // Always 200 so PayMongo does not retry a handled event.
        return response()->json(['received' => true]);
    }

    /** Depth-first search for one metadata key in the event payload. */
    private function findScalar(array $payload, string $key): ?string
    {
        if (array_key_exists($key, $payload) && is_scalar($payload[$key])) {
            return (string) $payload[$key];
        }

        foreach ($payload as $value) {
            if (is_array($value)) {
                $found = $this->findScalar($value, $key);
                if ($found !== null) {
                    return $found;
                }
            }
        }

        return null;
    }

    private function providerPaymentId(array $resource, array $attributes): ?string
    {
        $payment = $attributes['payments'][0]['id'] ?? null;

        if (is_string($payment) && $payment !== '') {
            return $payment;
        }

        // payment.paid: data.id is the payment id itself.
        $id = $resource['id'] ?? null;

        return is_string($id) && $id !== '' ? $id : null;
    }

    private function providerAmount(array $attributes, array $resource): ?int
    {
        $paid = $attributes['payments'][0]['attributes']['amount'] ?? null;
        if (is_numeric($paid)) {
            return (int) $paid;
        }

        $amount = $attributes['amount'] ?? null;
        if (is_numeric($amount)) {
            return (int) $amount;
        }

        $found = $this->findScalar($resource, 'amount');

        return is_numeric($found) ? (int) $found : null;
    }

    private function providerCurrency(array $attributes, array $resource): ?string
    {
        $paid = $attributes['payments'][0]['attributes']['currency'] ?? null;
        if (is_string($paid) && $paid !== '') {
            return $paid;
        }

        $currency = $attributes['currency'] ?? null;
        if (is_string($currency) && $currency !== '') {
            return $currency;
        }

        return $this->findScalar($resource, 'currency');
    }
}
