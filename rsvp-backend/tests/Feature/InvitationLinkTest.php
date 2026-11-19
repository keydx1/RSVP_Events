<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InvitationLinkTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        config(['app.frontend_url' => 'http://localhost:5173']);
        $this->organizer = User::factory()->organizer()->create();
    }

    public function test_invitation_and_share_links_point_at_the_frontend(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $guest = Guest::factory()->create(['event_id' => $event->id]);

        $send = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$event->id}/invitations/send", ['all' => true])
            ->assertOk();

        $this->assertSame(
            "http://localhost:5173/guest/{$guest->invitation_token}/invitation",
            $send->json('data.invitations.0.url'),
        );

        $share = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$event->id}/invitations/share")
            ->assertOk();

        $this->assertSame($event->slug, $share->json('data.slug'));
        $this->assertSame(
            "http://localhost:5173/guest/public/{$event->slug}",
            $share->json('data.public_url'),
        );

        // The invitation bundle exposes the same working link.
        $this->getJson("/api/invitations/{$guest->invitation_token}")
            ->assertOk()
            ->assertJsonPath(
                'data.guest.invitation_url',
                "http://localhost:5173/guest/{$guest->invitation_token}/invitation",
            );
    }
}
