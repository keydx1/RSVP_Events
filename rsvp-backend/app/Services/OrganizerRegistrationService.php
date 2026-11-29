<?php

namespace App\Services;

use App\Enums\OrganizerApplicationStatus;
use App\Enums\PaymentStatus;
use App\Enums\RoleName;
use App\Models\OrganizerApplication;
use App\Models\OrganizerSubscription;
use App\Models\Payment;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\Payments\PayMongoClient;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Single source of truth for organizer registration, activation, renewal and
 * expiry. The `organizer` role is only ever granted from `activate()` — never
 * from a registration request.
 */
class OrganizerRegistrationService
{
    public function __construct(private AuditService $audit) {}

    public function fee(): int
    {
        $configured = (int) config('organizer.monthly_fee', 0);

        if ($configured > 0) {
            return $configured;
        }

        return (int) (SystemSetting::value('payment.organizer_fee', 20000) ?: 20000);
    }

    /** @return array<string, mixed> */
    public function paymentConfig(): array
    {
        $mode = (string) SystemSetting::value('payment.mode', 'manual');

        return [
            'amount' => $this->fee(),
            'currency' => 'PHP',
            'gcash_number' => (string) SystemSetting::value('payment.gcash_number', '09270377666'),
            'gcash_name' => (string) SystemSetting::value('payment.gcash_name', 'RSVP Event'),
            'mode' => $mode === 'gateway' ? 'gateway' : 'manual',
            'gateway' => (string) SystemSetting::value('payment.gateway', 'paymongo'),
            'gateway_enabled' => $mode === 'gateway' && app(\App\Services\Payments\PayMongoClient::class)->isConfigured(),
            'period_days' => 30,
        ];
    }

    public function shouldUseGateway(): bool
    {
        return (bool) $this->paymentConfig()['gateway_enabled'];
    }

    /** Create a hosted PayMongo checkout and remember the pending payment. */
    public function startCheckout(OrganizerApplication $application): string
    {
        $session = app(PayMongoClient::class)->createCheckoutSession(
            $application,
            'Organizer access (30 days)',
        );

        Payment::create([
            'user_id' => $application->user_id,
            'organizer_application_id' => $application->id,
            'provider' => 'paymongo',
            'provider_checkout_id' => $session['checkout_id'],
            'amount' => $application->amount,
            'currency' => 'PHP',
            'status' => PaymentStatus::PENDING->value,
            'raw_payload' => $session['raw'],
        ]);

        return (string) $session['checkout_url'];
    }

    /** @return array<string, mixed> */
    public function applicationPayload(OrganizerApplication $application, ?string $checkoutUrl = null): array
    {
        $payment = $this->paymentConfig();
        $payment['checkout_url'] = $checkoutUrl;

        return [
            'application_token' => $application->application_token,
            'status' => $application->status,
            'payment' => $payment,
        ];
    }

    /** @return array<string, mixed> */
    public function statusPayload(OrganizerApplication $application): array
    {
        return [
            'application_token' => $application->application_token,
            'status' => $application->status,
            'status_label' => OrganizerApplicationStatus::tryFrom($application->status)?->label(),
            'is_renewal' => (bool) $application->is_renewal,
            'rejection_reason' => $application->rejection_reason,
            'reviewed_at' => $application->reviewed_at?->toIso8601String(),
            'created_at' => $application->created_at?->toIso8601String(),
            'payment' => $this->paymentConfig(),
            'organizer_until' => $application->user?->organizer_until?->toIso8601String(),
        ];
    }

    /**
     * Organizer state used by the frontend to pick the right landing page.
     *
     * @return array{status: string, until: string|null}
     */
    public function organizerStatus(User $user): array
    {
        $until = $user->organizer_until;

        if ($until?->isFuture()) {
            return ['status' => 'active', 'until' => $until->toIso8601String()];
        }

        if ($until) {
            return ['status' => 'expired', 'until' => $until->toIso8601String()];
        }

        $application = OrganizerApplication::where('user_id', $user->id)->latest('id')->first();

        if ($application && in_array($application->status, OrganizerApplicationStatus::openValues(), true)) {
            return ['status' => $application->status, 'until' => null];
        }

        if ($application && $application->status === OrganizerApplicationStatus::REJECTED->value) {
            return ['status' => 'rejected', 'until' => null];
        }

        return ['status' => 'none', 'until' => null];
    }

    /**
     * Create a guest account + application. The user is signed in as a guest so
     * the pending page can poll; organizer access still requires activation.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?User $existingUser = null, bool $renewal = false): OrganizerApplication
    {
        return DB::transaction(function () use ($data, $existingUser, $renewal) {
            // The account must still exist when the application is written: an
            // admin may delete it while the applicant is on the form.
            if ($existingUser && ! User::whereKey($existingUser->id)->exists()) {
                throw ValidationException::withMessages([
                    'email' => ['This account is no longer available. Please sign in again.'],
                ]);
            }

            $email = strtolower(trim((string) ($existingUser?->email ?? $data['email'])));

            if ($existingUser) {
                $this->assertNoOpenApplication($email, $existingUser->id);
                $user = $existingUser;
            } else {
                $this->assertNoOpenApplication($email);

                $role = Role::where('name', RoleName::GUEST->value)->firstOrFail();

                $user = User::create([
                    'name' => $data['name'],
                    'email' => $email,
                    'password' => $data['password'],
                    'phone' => $data['phone'] ?? null,
                    'role_id' => $role->id,
                    'status' => 'active',
                    'email_verified_at' => now(),
                ]);

                // No session is created here on purpose: an application that is
                // still unpaid must never sign the applicant in to any role.
                // The verified GCash receipt signs them in after activation.
            }

            $validIdPath = null;
            if (! empty($data['valid_id']) && $data['valid_id'] instanceof UploadedFile) {
                $validIdPath = $data['valid_id']->store('organizer-applications/ids', 'local');
            }

            $application = OrganizerApplication::create([
                'user_id' => $user->id,
                'application_token' => Str::random(64),
                'full_name' => $data['name'] ?? $user->name,
                'email' => $email,
                'phone' => $data['phone'] ?? $user->phone ?? '-',
                'organization_name' => $data['organization_name'] ?? null,
                'event_types' => $data['event_types'] ?? null,
                'valid_id_path' => $validIdPath,
                'valid_id_name' => $data['valid_id_name'] ?? null,
                'amount' => $this->fee(),
                'is_renewal' => $renewal,
                'status' => OrganizerApplicationStatus::PAYMENT_PENDING->value,
            ]);

            $this->audit->log('organizer.application_submitted', $application, [], [
                'email' => $email,
                'renewal' => $renewal,
            ]);

            return $application;
        });
    }

    /** Start a renewal for an existing (or expired) organizer. */
    public function createRenewal(User $user): OrganizerApplication
    {
        $this->assertNoOpenApplication($user->email, $user->id);

        // A renewal after the month ended must still inherit the organization
        // details from the application that was set aside as expired.
        $last = OrganizerApplication::where('user_id', $user->id)
            ->whereIn('status', [
                OrganizerApplicationStatus::PAID->value,
                OrganizerApplicationStatus::EXPIRED->value,
            ])
            ->latest()
            ->first();

        return $this->create([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'organization_name' => $last?->organization_name,
            'event_types' => $last?->event_types,
        ], $user, true);
    }

    /**
     * Store a GCash receipt and activate organizer access immediately — no
     * admin approval gate. Duplicate reference/hash checks run inside a
     * locked transaction, so a replayed receipt never activates twice.
     *
     * @param  array<string, mixed>  $data
     */
    public function uploadProof(OrganizerApplication $application, array $data, UploadedFile $proof): OrganizerApplication
    {
        if (! $application->user_id) {
            throw ValidationException::withMessages([
                'proof' => ['This application is no longer linked to an account. Start a new application.'],
            ]);
        }

        if (! in_array($application->status, OrganizerApplicationStatus::openValues(), true)) {
            throw ValidationException::withMessages([
                'proof' => ['This application is no longer accepting proof of payment.'],
            ]);
        }

        $hash = hash_file('sha256', $proof->getRealPath()) ?: null;

        return DB::transaction(function () use ($application, $data, $proof, $hash) {
            $locked = OrganizerApplication::whereKey($application->getKey())->lockForUpdate()->firstOrFail();

            $duplicate = OrganizerApplication::query()
                ->where('id', '!=', $locked->id)
                ->where(function ($query) use ($data, $hash) {
                    $query->where('gcash_reference', $data['gcash_reference']);

                    if ($hash) {
                        $query->orWhere('proof_hash', $hash);
                    }
                })
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'gcash_reference' => ['This GCash reference or receipt has already been used.'],
                ]);
            }

            $oldProof = $locked->proof_path;
            $path = $proof->store('organizer-applications/proofs', 'local');

            $locked->forceFill([
                'proof_path' => $path,
                'proof_type' => $data['proof_type'],
                'proof_hash' => $hash,
                'gcash_reference' => $data['gcash_reference'],
                'gcash_sender_number' => $data['gcash_sender_number'] ?? null,
                'declared_amount' => (int) $data['declared_amount'],
                'proof_uploaded_at' => now(),
                'rejection_reason' => null,
            ])->save();

            if ($oldProof && $oldProof !== $path) {
                Storage::disk('local')->delete($oldProof);
            }

            $this->audit->log('payment.proof_uploaded', $locked, [], [
                'reference' => $locked->gcash_reference,
                'amount' => $locked->declared_amount,
            ]);

            // The receipt is the payment. Activation happens in the same
            // transaction so a failed activation never leaves a paid-looking
            // application behind.
            $payment = Payment::create([
                'user_id' => $locked->user_id,
                'organizer_application_id' => $locked->id,
                'provider' => 'gcash_manual',
                'amount' => $locked->amount,
                'currency' => 'PHP',
                'status' => PaymentStatus::PENDING->value,
            ]);

            $this->activate($locked, $payment);

            return $locked->fresh();
        });
    }

    /**
     * Admin fallback for an application that has a verified receipt but never
     * activated. New receipts activate from `uploadProof()` directly.
     */
    public function approve(OrganizerApplication $application, User $reviewer): User
    {
        $application->refresh();

        $payment = $application->payments()
            ->where('provider', 'gcash_manual')
            ->where('status', PaymentStatus::PENDING->value)
            ->latest()
            ->first();

        $payment ??= Payment::create([
            'user_id' => $application->user_id,
            'organizer_application_id' => $application->id,
            'provider' => 'gcash_manual',
            'amount' => $application->amount,
            'currency' => 'PHP',
            'status' => PaymentStatus::PENDING->value,
        ]);

        $application->forceFill(['reviewed_by' => $reviewer->id])->save();

        return $this->activate($application, $payment);
    }

    /**
     * The only path that grants the organizer role. Used by receipt upload,
     * legacy admin approval and the signed PayMongo webhook.
     */
    public function activate(OrganizerApplication $application, Payment $payment): User
    {
        if ($payment->provider === 'gcash_manual') {
            abort_unless(
                $application->hasVerifiedProof(),
                422,
                'A GCash receipt is required before activating organizer access.'
            );
        }

        return DB::transaction(function () use ($application, $payment) {
            $app = OrganizerApplication::whereKey($application->getKey())->lockForUpdate()->firstOrFail();

            $user = User::whereKey($app->user_id)->lockForUpdate()->firstOrFail();

            // Idempotent: a paid application is activated exactly once, so a
            // replayed webhook or a second approve never extends it twice.
            if ($app->status === OrganizerApplicationStatus::PAID->value) {
                return $user;
            }

            if ($app->gcash_reference) {
                abort_if(
                    OrganizerApplication::where('gcash_reference', $app->gcash_reference)
                        ->where('id', '!=', $app->id)
                        ->where('status', OrganizerApplicationStatus::PAID->value)
                        ->exists(),
                    422,
                    'This GCash reference has already been used.'
                );
            }

            $organizerRole = Role::where('name', RoleName::ORGANIZER->value)->firstOrFail();

            $startsAt = now();
            $base = $user->organizer_until && $user->organizer_until->isFuture()
                ? $user->organizer_until->copy()
                : $startsAt->copy();
            $endsAt = $base->addMonthNoOverflow();

            $user->forceFill([
                'role_id' => $organizerRole->id,
                'organizer_until' => $endsAt,
            ])->save();

            // Keep the signed-in guard in sync so the new role and access
            // window are usable in the same session, without re-login.
            if (Auth::id() === $user->id) {
                Auth::setUser($user);
            }

            OrganizerSubscription::create([
                'user_id' => $user->id,
                'payment_id' => $payment->id,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'status' => 'active',
            ]);

            $app->forceFill([
                'status' => OrganizerApplicationStatus::PAID->value,
                'reviewed_at' => now(),
            ])->save();

            $payment->forceFill([
                'status' => PaymentStatus::PAID->value,
                'paid_at' => now(),
                'user_id' => $user->id,
            ])->save();

            $this->audit->log('organizer.activated', $user, [], [
                'application_id' => $app->id,
                'until' => $endsAt->toIso8601String(),
            ]);

            return $user;
        });
    }

    public function reject(OrganizerApplication $application, User $reviewer, string $reason): OrganizerApplication
    {
        if ($application->status === OrganizerApplicationStatus::PAID->value) {
            throw ValidationException::withMessages([
                'application' => ['A paid application cannot be rejected.'],
            ]);
        }

        $application->forceFill([
            'status' => OrganizerApplicationStatus::REJECTED->value,
            'rejection_reason' => $reason,
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
        ])->save();

        // The reference stays claimed so the same receipt cannot be reused.
        $this->audit->log('organizer.rejected', $application, [], [
            'reason' => $reason,
        ]);

        return $application;
    }

    /** Admin-only: free a wrongly rejected reference for a legitimate retry. */
    public function releaseReference(OrganizerApplication $application): OrganizerApplication
    {
        if ($application->status !== OrganizerApplicationStatus::REJECTED->value) {
            throw ValidationException::withMessages([
                'application' => ['Only a rejected application can have its reference released.'],
            ]);
        }

        $old = [
            'gcash_reference' => $application->gcash_reference,
            'proof_hash' => $application->proof_hash,
        ];

        $application->forceFill([
            'gcash_reference' => null,
            'proof_hash' => null,
        ])->save();

        $this->audit->log('organizer.reference_released', $application, $old, []);

        return $application;
    }

    /**
     * Admin-only: remove an application, its private ID/receipt files and the
     * applicant's account, so the same person disappears from Users too.
     * Admin accounts are never removed through this path.
     */
    public function delete(OrganizerApplication $application): void
    {
        $snapshot = $application->only([
            'user_id', 'application_token', 'full_name', 'email', 'organization_name',
            'status', 'amount', 'gcash_reference', 'proof_hash',
        ]);

        $user = $application->user;

        DB::transaction(function () use ($application, $snapshot, $user) {
            $this->audit->log('organizer.application_deleted', $application, $snapshot, []);

            $paths = array_values(array_filter([
                $application->proof_path,
                $application->valid_id_path,
            ]));

            $application->delete();

            if ($paths) {
                Storage::disk('local')->delete($paths);
            }

            if ($user && $user->roleName() !== RoleName::ADMIN->value) {
                $this->audit->log('user.deleted', $user, ['email' => $user->email], [
                    'via' => 'organizer_application',
                ]);

                $user->delete();
            }
        });
    }

    /**
     * Record a verified gateway payment and activate the application.
     * Returns false for amount/currency mismatches (never activates).
     *
     * @param  array<string, mixed>  $payload
     */
    public function recordGatewayPayment(
        string $token,
        string $providerPaymentId,
        int $amount,
        string $currency,
        array $payload,
    ): bool {
        $application = OrganizerApplication::where('application_token', $token)->first();

        if (! $application) {
            return false;
        }

        if ($amount !== (int) $application->amount || strtoupper($currency) !== 'PHP') {
            $this->audit->log('payment.amount_mismatch', $application, [], [
                'amount' => $amount,
                'currency' => $currency,
            ]);

            return false;
        }

        DB::transaction(function () use ($application, $providerPaymentId, $amount, $payload) {
            $payment = Payment::firstOrCreate(
                ['provider_payment_id' => $providerPaymentId],
                [
                    'user_id' => $application->user_id,
                    'organizer_application_id' => $application->id,
                    'provider' => 'paymongo',
                    'amount' => $amount,
                    'currency' => 'PHP',
                    'status' => PaymentStatus::PENDING->value,
                    'raw_payload' => $payload,
                ]
            );

            if ($payment->status !== PaymentStatus::PAID->value) {
                $this->activate($application, $payment);
            }
        });

        return true;
    }

    /**
     * Downgrade organizers whose paid month has ended. The historical
     * organizer_until timestamp is kept so the UI can offer a renewal.
     */
    public function expireSubscriptions(): int
    {
        OrganizerSubscription::where('status', 'active')
            ->where('ends_at', '<', now())
            ->update(['status' => 'expired']);

        $guestRole = Role::where('name', RoleName::GUEST->value)->firstOrFail();
        $expired = 0;

        User::query()
            ->whereNotNull('organizer_until')
            ->where('organizer_until', '<', now())
            ->whereHas('role', fn ($query) => $query->where('name', RoleName::ORGANIZER->value))
            ->chunkById(100, function ($users) use ($guestRole, &$expired) {
                foreach ($users as $user) {
                    // Set the finished month aside as expired. The receipt and
                    // GCash reference stay claimed on the application, so the
                    // same payment can never unlock a second month.
                    OrganizerApplication::where('user_id', $user->id)
                        ->where('status', OrganizerApplicationStatus::PAID->value)
                        ->update(['status' => OrganizerApplicationStatus::EXPIRED->value]);

                    $user->forceFill(['role_id' => $guestRole->id])->save();

                    $this->audit->log('organizer.expired', $user, ['role' => 'organizer'], [
                        'role' => 'guest',
                        'until' => $user->organizer_until?->toIso8601String(),
                    ]);

                    $expired++;
                }
            });

        return $expired;
    }

    private function assertNoOpenApplication(string $email, ?int $ignoreUserId = null): void
    {
        $exists = OrganizerApplication::query()
            ->where(function ($query) use ($email, $ignoreUserId) {
                $query->where('email', $email);

                if ($ignoreUserId) {
                    $query->where('user_id', $ignoreUserId);
                }
            })
            ->whereIn('status', OrganizerApplicationStatus::openValues())
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'email' => ['You already have a pending organizer application.'],
            ]);
        }
    }
}
