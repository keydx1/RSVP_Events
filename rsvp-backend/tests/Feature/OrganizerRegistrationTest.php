<?php

namespace Tests\Feature;

use App\Enums\OrganizerApplicationStatus;
use App\Enums\RoleName;
use App\Models\OrganizerApplication;
use App\Models\OrganizerSubscription;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OrganizerRegistrationTest extends TestCase
{
    use RefreshDatabase;

    /** A valid 1x1 PNG so the `image` rule passes without needing GD. */
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('local');

        $this->admin = User::factory()->admin()->create();
    }

    private function image(string $name = 'receipt.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode(self::PNG));
    }

    /** @param array<string, mixed> $overrides */
    private function apply(array $overrides = [])
    {
        $payload = array_merge([
            'name' => 'Maria Organizer',
            'email' => 'maria@gmail.com',
            'password' => 'Strong@12345',
            'password_confirmation' => 'Strong@12345',
            'phone' => '09171234567',
            'organization_name' => 'Maria Events',
            'event_types' => ['wedding', 'birthday'],
            'valid_id' => $this->image('id.png'),
            'terms' => '1',
        ], $overrides);

        // Unless a test deliberately changes it, the ID name matches the name.
        $payload['valid_id_name'] ??= $payload['name'];

        return $this->post('/api/organizer-applications', $payload, ['Accept' => 'application/json']);
    }

    private function tokenFrom($response): string
    {
        return $response->json('data.application_token');
    }

    private function uploadProof(string $token, array $overrides = [])
    {
        return $this->post("/api/organizer-applications/{$token}/proof", array_merge([
            'proof' => $this->image(),
            'proof_type' => 'gcash_receipt',
            'gcash_reference' => '1234567890123',
            'gcash_sender_number' => '09171234567',
            'declared_amount' => 20000,
            'recipient_confirmed' => '1',
        ], $overrides), ['Accept' => 'application/json']);
    }

    public function test_application_creates_a_guest_account_without_organizer_access(): void
    {
        $response = $this->apply()->assertStatus(201)
            ->assertJsonPath('data.status', OrganizerApplicationStatus::PAYMENT_PENDING->value)
            ->assertJsonPath('data.payment.amount', 20000)
            ->assertJsonPath('data.payment.gcash_number', '09270377666');

        $token = $this->tokenFrom($response);
        $this->assertSame(64, strlen($token));

        $user = User::where('email', 'maria@gmail.com')->firstOrFail();
        $this->assertSame(RoleName::GUEST->value, $user->roleName());
        $this->assertNull($user->organizer_until);

        $this->assertDatabaseHas('organizer_applications', [
            'application_token' => $token,
            'status' => 'payment_pending',
        ]);

        // An unpaid application creates no session and no role, so a refresh
        // never drops the applicant into any area.
        $this->assertGuest();
        $this->getJson('/api/organizer/dashboard')->assertUnauthorized();
    }

    public function test_a_signed_in_guest_can_apply_without_reentering_account_details(): void
    {
        $user = User::factory()->guest()->create([
            'name' => 'Maria Organizer',
            'email' => 'maria@gmail.com',
            'phone' => '09171234567',
        ]);

        $this->actingAs($user)
            ->post('/api/organizer-applications/mine', [
                'phone' => '09171234567',
                'organization_name' => 'Maria Events',
                'event_types' => ['wedding'],
                'valid_id_name' => 'Maria Organizer',
                'valid_id' => $this->image('id.png'),
                'terms' => '1',
            ], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('data.status', OrganizerApplicationStatus::PAYMENT_PENDING->value);

        $this->assertDatabaseHas('organizer_applications', [
            'user_id' => $user->id,
            'email' => 'maria@gmail.com',
            'organization_name' => 'Maria Events',
            'status' => 'payment_pending',
        ]);

        // The existing account is reused instead of creating a second one.
        $this->assertSame(1, User::where('email', 'maria@gmail.com')->count());
    }

    public function test_uploading_a_gcash_receipt_activates_organizer_access_immediately(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        $this->uploadProof($token)->assertOk()
            ->assertJsonPath('data.status', OrganizerApplicationStatus::PAID->value);

        $user = User::where('email', 'maria@gmail.com')->firstOrFail();
        $this->assertSame(RoleName::ORGANIZER->value, $user->roleName());
        $this->assertTrue($user->organizer_until->isFuture());
        $this->assertSame(
            1,
            OrganizerSubscription::where('user_id', $user->id)->where('status', 'active')->count(),
        );

        // The verified receipt is the first point where the applicant holds a
        // session, and it opens the workspace without an admin step.
        $this->assertAuthenticatedAs($user);
        $this->getJson('/api/organizer/dashboard')->assertOk();
    }

    public function test_manual_approval_without_a_gcash_receipt_is_rejected(): void
    {
        // Fresh application, no proof uploaded.
        $application = OrganizerApplication::create([
            'user_id' => User::factory()->guest()->create()->id,
            'application_token' => str_repeat('a', 64),
            'full_name' => 'No Proof',
            'email' => 'noproof@gmail.com',
            'phone' => '09170000000',
            'amount' => 20000,
            'status' => 'payment_pending',
        ]);

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/organizer-applications/{$application->id}/approve")
            ->assertStatus(422);

        $this->assertDatabaseMissing('organizer_subscriptions', ['user_id' => $application->user_id]);
    }

    public function test_non_gcash_proof_types_are_rejected(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        $this->uploadProof($token, ['proof_type' => 'maya_receipt'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['proof_type']]);
    }

    public function test_reference_accepts_thirteen_to_twenty_digits(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        foreach (['12345', '123456789012345678901'] as $reference) {
            $this->uploadProof($token, ['gcash_reference' => $reference])
                ->assertStatus(422)
                ->assertJsonStructure(['errors' => ['gcash_reference']]);
        }

        $this->uploadProof($token, ['gcash_reference' => '12345678901234567890'])->assertOk();

        $this->assertDatabaseHas('organizer_applications', [
            'gcash_reference' => '12345678901234567890',
        ]);
    }

    public function test_the_same_reference_cannot_be_used_twice(): void
    {
        $first = $this->tokenFrom($this->apply()->assertStatus(201));
        $this->uploadProof($first)->assertOk();

        $second = $this->tokenFrom($this->apply([
            'email' => 'jose@gmail.com',
            'name' => 'Jose Organizer',
        ])->assertStatus(201));

        $this->uploadProof($second, ['proof' => $this->image('different.png')])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['gcash_reference']]);
    }

    public function test_the_same_screenshot_cannot_be_reused_under_another_reference(): void
    {
        $first = $this->tokenFrom($this->apply()->assertStatus(201));
        $this->uploadProof($first)->assertOk();

        $second = $this->tokenFrom($this->apply([
            'email' => 'jose@gmail.com',
            'name' => 'Jose Organizer',
        ])->assertStatus(201));

        // Same bytes, different filename + reference.
        $this->uploadProof($second, ['gcash_reference' => '9999999999999'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['gcash_reference']]);
    }

    public function test_a_second_open_application_for_the_same_email_is_rejected(): void
    {
        $this->apply()->assertStatus(201);
        $this->apply([
            'name' => 'Maria Again',
            'phone' => '09171234567',
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['email']]);
    }

    public function test_an_admin_can_still_approve_a_receipt_that_never_activated(): void
    {
        $applicant = User::factory()->guest()->create(['email' => 'legacy@gmail.com']);

        $application = OrganizerApplication::create([
            'user_id' => $applicant->id,
            'application_token' => str_repeat('b', 64),
            'full_name' => 'Legacy Organizer',
            'email' => 'legacy@gmail.com',
            'phone' => '09170000001',
            'amount' => 20000,
            'status' => OrganizerApplicationStatus::PAYMENT_PENDING->value,
            'proof_path' => 'organizer-applications/proofs/legacy.png',
            'proof_type' => 'gcash_receipt',
            'gcash_reference' => '1111111111111',
            'declared_amount' => 20000,
            'proof_uploaded_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/organizer-applications/{$application->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'paid');

        $user = $application->fresh('user')->user;
        $this->assertSame(RoleName::ORGANIZER->value, $user->roleName());
        $this->assertTrue($user->organizer_until->isFuture());
        $this->assertSame(1, OrganizerSubscription::where('user_id', $user->id)->where('status', 'active')->count());

        $this->actingAs($user->fresh())->getJson('/api/organizer/dashboard')->assertOk();
    }

    public function test_signed_webhook_activates_and_replays_are_idempotent(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        config([
            'services.paymongo.mode' => 'test',
            'services.paymongo.webhook_secret' => 'whsec_test',
        ]);

        $payload = [
            'data' => [
                'attributes' => [
                    'type' => 'payment.paid',
                    'livemode' => false,
                    'data' => [
                        'id' => 'pay_123',
                        'attributes' => [
                            'amount' => 20000,
                            'currency' => 'PHP',
                            'metadata' => ['application_token' => $token],
                        ],
                    ],
                ],
            ],
        ];

        $this->sendWebhook($payload)->assertOk();

        $user = OrganizerApplication::where('application_token', $token)->firstOrFail()->fresh('user')->user;
        $this->assertSame(RoleName::ORGANIZER->value, $user->roleName());
        $this->assertSame(1, OrganizerSubscription::where('user_id', $user->id)->count());
        $until = $user->organizer_until;

        // Replay: 200, but no double extension.
        $this->sendWebhook($payload)->assertOk();
        $this->assertTrue($until->equalTo($user->fresh()->organizer_until));
        $this->assertSame(1, OrganizerSubscription::where('user_id', $user->id)->count());
    }

    public function test_webhook_with_the_wrong_amount_does_not_activate(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        config([
            'services.paymongo.mode' => 'test',
            'services.paymongo.webhook_secret' => 'whsec_test',
        ]);

        $this->sendWebhook([
            'data' => [
                'attributes' => [
                    'type' => 'payment.paid',
                    'livemode' => false,
                    'data' => [
                        'id' => 'pay_wrong',
                        'attributes' => [
                            'amount' => 10000,
                            'currency' => 'PHP',
                            'metadata' => ['application_token' => $token],
                        ],
                    ],
                ],
            ],
        ])->assertOk();

        $user = OrganizerApplication::where('application_token', $token)->firstOrFail()->fresh('user')->user;
        $this->assertSame(RoleName::GUEST->value, $user->roleName());
        $this->assertSame(0, OrganizerSubscription::where('user_id', $user->id)->count());
    }

    public function test_a_webhook_with_an_invalid_signature_is_rejected(): void
    {
        config([
            'services.paymongo.mode' => 'test',
            'services.paymongo.webhook_secret' => 'whsec_test',
        ]);

        $json = json_encode(['data' => ['attributes' => ['type' => 'payment.paid']]]);

        $this->call('POST', '/api/webhooks/paymongo', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_PAYMONGO-SIGNATURE' => 't='.time().',te=not-a-real-signature',
        ], $json)->assertStatus(400);
    }

    public function test_an_expired_organizer_is_blocked_and_downgraded(): void
    {
        $organizer = User::factory()->organizer()->create([
            'organizer_until' => now()->subDay(),
        ]);

        $this->actingAs($organizer)->getJson('/api/organizer/dashboard')
            ->assertStatus(403)
            ->assertJsonPath('errors.subscription.0', 'expired');

        $this->artisan('organizer:expire-subscriptions')->assertSuccessful();

        $this->assertSame(RoleName::GUEST->value, $organizer->fresh()->roleName());
        $this->assertNotNull($organizer->fresh()->organizer_until);

        // The historical timestamp keeps the renewal page reachable.
        $this->actingAs($organizer->fresh())->getJson('/api/organizer/subscription')
            ->assertOk()
            ->assertJsonPath('data.organizer.status', 'expired');
    }

    public function test_a_finished_month_sets_the_application_aside_as_expired(): void
    {
        $organizer = User::factory()->organizer()->create([
            'organizer_until' => now()->subDay(),
        ]);

        $application = OrganizerApplication::create([
            'user_id' => $organizer->id,
            'application_token' => str_repeat('e', 64),
            'full_name' => $organizer->name,
            'email' => $organizer->email,
            'phone' => '09170000009',
            'organization_name' => 'Set Aside Events',
            'event_types' => ['wedding'],
            'amount' => 20000,
            'status' => OrganizerApplicationStatus::PAID->value,
            'proof_path' => 'organizer-applications/proofs/finished.png',
            'proof_type' => 'gcash_receipt',
            'proof_hash' => str_repeat('a', 64),
            'gcash_reference' => '9999999999999',
            'declared_amount' => 20000,
            'proof_uploaded_at' => now()->subMonth(),
        ]);

        $this->artisan('organizer:expire-subscriptions')->assertSuccessful();

        $this->assertSame(OrganizerApplicationStatus::EXPIRED->value, $application->fresh()->status);
        // The payment stays claimed on the set-aside application.
        $this->assertSame('9999999999999', $application->fresh()->gcash_reference);

        // Admins read finished months from their own table.
        $this->actingAs($this->admin)
            ->getJson('/api/admin/organizer-applications?status=expired')
            ->assertOk()
            ->assertJsonPath('data.0.id', $application->id)
            ->assertJsonPath('data.0.status', 'expired');

        // A renewal still inherits the organization details instead of
        // starting from a blank form.
        $this->actingAs($organizer->fresh())
            ->postJson('/api/organizer/subscription/renew')
            ->assertStatus(201)
            ->assertJsonPath('data.status', OrganizerApplicationStatus::PAYMENT_PENDING->value);

        $renewal = OrganizerApplication::where('user_id', $organizer->id)
            ->where('id', '!=', $application->id)
            ->latest('id')
            ->firstOrFail();

        $this->assertSame('Set Aside Events', $renewal->organization_name);
        $this->assertSame(['wedding'], $renewal->event_types);
    }

    public function test_renewal_extends_from_the_current_end_date(): void
    {
        $organizer = User::factory()->organizer()->create([
            'organizer_until' => now()->addDays(10),
        ]);
        $currentUntil = $organizer->organizer_until->copy();

        $token = $this->actingAs($organizer)
            ->postJson('/api/organizer/subscription/renew')
            ->assertStatus(201)
            ->json('data.application_token');

        $this->uploadProof($token, ['gcash_reference' => '5555555555555'])->assertOk()
            ->assertJsonPath('data.status', OrganizerApplicationStatus::PAID->value);

        // The receipt activates the extension on its own — no admin approval.
        $this->assertTrue(
            $currentUntil->copy()->addMonthNoOverflow()->equalTo($organizer->fresh()->organizer_until),
        );
    }

    public function test_rejected_references_stay_claimed_until_an_admin_releases_them(): void
    {
        $applicant = User::factory()->guest()->create(['email' => 'legacy2@gmail.com']);

        $application = OrganizerApplication::create([
            'user_id' => $applicant->id,
            'application_token' => str_repeat('c', 64),
            'full_name' => 'Legacy Two',
            'email' => 'legacy2@gmail.com',
            'phone' => '09170000002',
            'amount' => 20000,
            'status' => OrganizerApplicationStatus::PAYMENT_PENDING->value,
            'proof_path' => 'organizer-applications/proofs/legacy2.png',
            'proof_type' => 'gcash_receipt',
            'gcash_reference' => '2222222222222',
            'declared_amount' => 20000,
            'proof_uploaded_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/organizer-applications/{$application->id}/reject", [
                'reason' => 'Receipt is not a GCash receipt.',
            ])->assertOk()->assertJsonPath('data.status', 'rejected');

        $this->assertSame('2222222222222', $application->fresh()->gcash_reference);

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/organizer-applications/{$application->id}/release-reference")
            ->assertOk();

        $this->assertNull($application->fresh()->gcash_reference);
    }

    public function test_deleting_an_application_deletes_the_account_too(): void
    {
        $applicant = User::factory()->guest()->create(['email' => 'delete-me@gmail.com']);

        $application = OrganizerApplication::create([
            'user_id' => $applicant->id,
            'application_token' => str_repeat('d', 64),
            'full_name' => $applicant->name,
            'email' => 'delete-me@gmail.com',
            'phone' => '09170000010',
            'amount' => 20000,
            'status' => OrganizerApplicationStatus::PAYMENT_PENDING->value,
        ]);

        $this->actingAs($this->admin)
            ->deleteJson("/api/admin/organizer-applications/{$application->id}")
            ->assertOk();

        $this->assertDatabaseMissing('organizer_applications', ['id' => $application->id]);
        $this->assertDatabaseMissing('users', ['id' => $applicant->id]);
    }

    public function test_only_admins_can_review_applications(): void
    {
        $guest = User::factory()->guest()->create();
        $organizer = User::factory()->organizer()->create();

        $this->actingAs($guest)->getJson('/api/admin/organizer-applications')->assertStatus(403);
        $this->actingAs($organizer)->getJson('/api/admin/organizer-applications')->assertStatus(403);

        $this->actingAs($this->admin)->getJson('/api/admin/organizer-applications')
            ->assertOk()
            ->assertJsonStructure(['data', 'meta']);
    }

    public function test_session_payload_exposes_the_organizer_state(): void
    {
        $token = $this->tokenFrom($this->apply()->assertStatus(201));

        // Before the payment there is no session; the application token is the
        // only credential, so a refresh cannot sign the applicant in.
        $this->assertGuest();
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson("/api/organizer-applications/{$token}/status")
            ->assertOk()
            ->assertJsonPath('data.status', 'payment_pending');

        $this->uploadProof($token)->assertOk();

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.organizer.status', 'active');
    }

    public function test_registration_validates_email_phone_password_and_terms(): void
    {
        $this->apply(['email' => 'maria@yahoo.com'])
            ->assertStatus(422)->assertJsonStructure(['errors' => ['email']]);

        $this->apply(['phone' => '12345'])
            ->assertStatus(422)->assertJsonStructure(['errors' => ['phone']]);

        $this->apply(['password' => 'weakpass', 'password_confirmation' => 'weakpass'])
            ->assertStatus(422)->assertJsonStructure(['errors' => ['password']]);

        $this->apply(['terms' => ''])
            ->assertStatus(422)->assertJsonStructure(['errors' => ['terms']]);
    }

    public function test_full_name_must_match_the_name_on_the_valid_id(): void
    {
        $this->apply(['valid_id_name' => 'Someone Else'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['valid_id_name']]);

        $this->assertDatabaseMissing('users', ['email' => 'maria@gmail.com']);
    }

    public function test_name_matching_ignores_case_order_punctuation_and_accents(): void
    {
        $this->apply([
            'name' => 'Maria Dela Cruz',
            'valid_id_name' => 'DELA CRUZ, MARÍA',
        ])->assertStatus(201);

        $this->assertDatabaseHas('users', ['email' => 'maria@gmail.com']);
        $this->assertDatabaseHas('organizer_applications', [
            'email' => 'maria@gmail.com',
            'valid_id_name' => 'DELA CRUZ, MARÍA',
        ]);
    }

    /** Build a correctly signed PayMongo webhook request. */
    private function sendWebhook(array $payload)
    {
        $json = json_encode($payload);
        $timestamp = time();
        $signature = hash_hmac('sha256', $timestamp.'.'.$json, 'whsec_test');

        return $this->call('POST', '/api/webhooks/paymongo', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_PAYMONGO-SIGNATURE' => "t={$timestamp},te={$signature}",
        ], $json);
    }
}
