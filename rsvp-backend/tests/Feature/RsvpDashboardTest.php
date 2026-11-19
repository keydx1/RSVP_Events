<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RsvpDashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    private Event $event;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->organizer = User::factory()->organizer()->create();
        $this->event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
    }

    private function guest(string $name = null): Guest
    {
        return Guest::factory()->create([
            'event_id' => $this->event->id,
            ...($name ? ['name' => $name] : []),
        ]);
    }

    public function test_a_guest_must_give_a_reason_to_decline(): void
    {
        $guest = $this->guest();
        $url = "/api/invitations/{$guest->invitation_token}/rsvp";

        $this->postJson($url, ['status' => 'declined'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['decline_reason']]);

        $this->assertDatabaseMissing('rsvps', ['guest_id' => $guest->id]);

        $this->postJson($url, ['status' => 'declined', 'decline_reason' => 'Travelling that week.'])
            ->assertOk()
            ->assertJsonPath('data.rsvp.status', 'declined')
            ->assertJsonPath('data.rsvp.decline_reason', 'Travelling that week.');

        $this->assertDatabaseHas('rsvps', [
            'guest_id' => $guest->id,
            'status' => 'declined',
            'decline_reason' => 'Travelling that week.',
        ]);
    }

    public function test_switching_back_to_attending_clears_the_decline_reason(): void
    {
        $guest = $this->guest();
        $url = "/api/invitations/{$guest->invitation_token}/rsvp";

        $this->postJson($url, ['status' => 'declined', 'decline_reason' => 'Away.'])->assertOk();
        $this->postJson($url, ['status' => 'confirmed', 'guest_count' => 1])
            ->assertOk()
            ->assertJsonPath('data.rsvp.decline_reason', null);

        // Still one row per guest, and the reason is gone.
        $this->assertSame(1, Rsvp::where('guest_id', $guest->id)->count());
        $this->assertDatabaseHas('rsvps', ['guest_id' => $guest->id, 'status' => 'confirmed']);
    }

    public function test_the_summary_counts_invited_attending_declined_and_silent_guests(): void
    {
        $attending = $this->guest();
        $declined = $this->guest();
        $maybe = $this->guest();
        $this->guest(); // never answers

        Rsvp::factory()->seats(2)->create([
            'event_id' => $this->event->id,
            'guest_id' => $attending->id,
        ]);
        Rsvp::factory()->declined()->create([
            'event_id' => $this->event->id,
            'guest_id' => $declined->id,
        ]);
        Rsvp::factory()->create([
            'event_id' => $this->event->id,
            'guest_id' => $maybe->id,
            'status' => 'maybe',
            'guest_count' => 1,
        ]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/summary")
            ->assertOk()
            ->assertJsonPath('data.invited', 4)
            ->assertJsonPath('data.attending', 1)
            ->assertJsonPath('data.not_attending', 1)
            ->assertJsonPath('data.maybe', 1)
            ->assertJsonPath('data.no_response', 1)
            ->assertJsonPath('data.responding', 3)
            ->assertJsonPath('data.attending_seats', 2)
            ->assertJsonPath('data.response_rate', 75);
    }

    public function test_the_no_response_list_only_holds_guests_who_have_not_answered(): void
    {
        $answered = $this->guest('Ada Answered');
        $pending = $this->guest('Pia Pending');
        $this->guest('Sam Silent');

        Rsvp::factory()->create([
            'event_id' => $this->event->id,
            'guest_id' => $answered->id,
        ]);
        Rsvp::factory()->create([
            'event_id' => $this->event->id,
            'guest_id' => $pending->id,
            'status' => 'pending',
            'responded_at' => null,
        ]);

        $response = $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/no-response")
            ->assertOk();

        $names = collect($response->json('data'))->pluck('name')->all();
        $this->assertContains('Sam Silent', $names);
        $this->assertContains('Pia Pending', $names);
        $this->assertNotContains('Ada Answered', $names);

        $search = $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/no-response?search=Sam")
            ->assertOk();

        $this->assertSame(['Sam Silent'], collect($search->json('data'))->pluck('name')->all());
    }

    public function test_the_response_list_includes_the_decline_reason(): void
    {
        $guest = $this->guest('Nina No');
        Rsvp::factory()->declined()->create([
            'event_id' => $this->event->id,
            'guest_id' => $guest->id,
            'decline_reason' => 'Recovering from surgery.',
        ]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps?status=declined")
            ->assertOk()
            ->assertJsonPath('data.0.guest.name', 'Nina No')
            ->assertJsonPath('data.0.decline_reason', 'Recovering from surgery.');
    }

    public function test_an_organizer_can_record_a_reason_for_a_declined_guest(): void
    {
        $guest = $this->guest();
        $rsvp = Rsvp::factory()->create([
            'event_id' => $this->event->id,
            'guest_id' => $guest->id,
        ]);

        $this->actingAs($this->organizer)
            ->patchJson("/api/organizer/events/{$this->event->id}/rsvps/{$rsvp->id}", [
                'status' => 'declined',
                'decline_reason' => 'Called to say they are abroad.',
            ])
            ->assertOk()
            ->assertJsonPath('data.decline_reason', 'Called to say they are abroad.');

        $this->assertDatabaseHas('rsvps', [
            'id' => $rsvp->id,
            'status' => 'declined',
            'decline_reason' => 'Called to say they are abroad.',
        ]);
    }

    public function test_another_organizer_cannot_read_or_change_rsvp_records(): void
    {
        $other = User::factory()->organizer()->create();
        $guest = $this->guest();
        $rsvp = Rsvp::factory()->create([
            'event_id' => $this->event->id,
            'guest_id' => $guest->id,
        ]);

        $this->actingAs($other)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps")
            ->assertStatus(403);
        $this->actingAs($other)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/summary")
            ->assertStatus(403);
        $this->actingAs($other)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/no-response")
            ->assertStatus(403);
        $this->actingAs($other)
            ->patchJson("/api/organizer/events/{$this->event->id}/rsvps/{$rsvp->id}", ['status' => 'confirmed'])
            ->assertStatus(403);
    }
}
