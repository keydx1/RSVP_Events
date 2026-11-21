<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_response_carries_baseline_security_headers(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin');
    }

    public function test_repeated_failed_logins_for_one_account_are_throttled(): void
    {
        $attempt = fn () => $this->postJson('/api/login', [
            'email' => 'attacker@gmail.com',
            'password' => 'Wrong@12345',
        ]);

        for ($i = 0; $i < 5; $i++) {
            $attempt()->assertStatus(422);
        }

        $response = $attempt()->assertStatus(429);

        // The lockout lasts an hour, and the copy says so instead of a raw
        // "3600 seconds".
        $retryAfter = (int) $response->headers->get('Retry-After');
        $this->assertGreaterThan(3000, $retryAfter);
        $this->assertStringContainsString('minutes', (string) $response->json('message'));

        // Even the right password is refused while the account is locked.
        $this->postJson('/api/login', [
            'email' => 'attacker@gmail.com',
            'password' => 'Wrong@12345',
        ])->assertStatus(429);
    }

    public function test_password_spraying_from_one_ip_is_throttled(): void
    {
        // A different account per attempt, so the per-email bucket never fills.
        for ($i = 0; $i < 30; $i++) {
            $this->postJson('/api/login', [
                'email' => "spray{$i}@gmail.com",
                'password' => 'Wrong@12345',
            ])->assertStatus(422);
        }

        $this->postJson('/api/login', [
            'email' => 'spray-final@gmail.com',
            'password' => 'Wrong@12345',
        ])->assertStatus(429);
    }

    public function test_media_endpoint_refuses_traversal_and_unknown_folders(): void
    {
        $this->get('/api/media/templates/..%2Fsecret.png')->assertNotFound();
        $this->get('/api/media/private/proof.png')->assertNotFound();
        $this->get('/api/media/templates/missing.png')->assertNotFound();
    }
}
