<?php

namespace App\Services\Payments;

use App\Models\OrganizerApplication;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Thin PayMongo client for hosted GCash checkout.
 *
 * Manual GCash proof review is the default; this client only runs when the
 * payment.mode setting is "gateway" and a secret key is configured. Nothing in
 * the browser ever sees the secret key.
 */
class PayMongoClient
{
    public function isConfigured(): bool
    {
        return filled(config('services.paymongo.secret_key'));
    }

    public function isLiveMode(): bool
    {
        return config('services.paymongo.mode') === 'live';
    }

    /**
     * Create a hosted Checkout Session for one organizer application.
     *
     * @return array{checkout_url: string, checkout_id: string|null, raw: array}
     */
    public function createCheckoutSession(OrganizerApplication $application, string $description): array
    {
        $secret = config('services.paymongo.secret_key');

        if (! filled($secret)) {
            throw new RuntimeException('PayMongo is not configured.');
        }

        $frontend = rtrim((string) config('app.frontend_url', config('app.url')), '/');
        $returnUrl = $frontend.'/organizer/pending?token='.$application->application_token;

        $response = Http::withBasicAuth($secret, '')
            ->acceptJson()
            ->post(rtrim(config('services.paymongo.base_url'), '/').'/v1/checkout_sessions', [
                'data' => [
                    'attributes' => [
                        'line_items' => [[
                            'currency' => 'PHP',
                            'amount' => (int) $application->amount,
                            'name' => 'Organizer monthly access',
                            'description' => $description,
                            'quantity' => 1,
                        ]],
                        'payment_method_types' => ['gcash'],
                        'success_url' => $returnUrl,
                        'cancel_url' => $returnUrl,
                        'description' => $description,
                        'metadata' => ['application_token' => $application->application_token],
                    ],
                ],
            ]);

        if ($response->failed()) {
            throw new RuntimeException('PayMongo checkout failed: '.$response->body());
        }

        $data = $response->json('data', []);

        return [
            'checkout_url' => (string) ($data['attributes']['checkout_url'] ?? ''),
            'checkout_id' => $data['id'] ?? null,
            'raw' => is_array($data) ? $data : [],
        ];
    }

    /**
     * Verify the `Paymongo-Signature` header (t=,te=,li=) over the raw body.
     * Test mode events are checked against `te`, live events against `li`.
     */
    public function assertValidSignature(Request $request): void
    {
        $secret = config('services.paymongo.webhook_secret');

        abort_unless(filled($secret), 400, 'Webhook secret is not configured.');

        $header = (string) $request->header('Paymongo-Signature');
        abort_if($header === '', 400, 'Missing signature.');

        $parts = [];
        foreach (explode(',', $header) as $pair) {
            [$key, $value] = array_pad(explode('=', trim($pair), 2), 2, null);
            if ($key !== null && $value !== null) {
                $parts[$key] = $value;
            }
        }

        $timestamp = $parts['t'] ?? null;
        $expected = $this->isLiveMode() ? ($parts['li'] ?? null) : ($parts['te'] ?? null);

        abort_if(! $timestamp || ! $expected, 400, 'Invalid signature header.');

        $computed = hash_hmac('sha256', $timestamp.'.'.$request->getContent(), (string) $secret);

        abort_unless(hash_equals($computed, $expected), 400, 'Invalid signature.');
    }
}
