<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GuestRsvpTest extends TestCase
{
    use RefreshDatabase;

    private function invitation(): array
    {
        $event = Event::factory()->create(['capacity' => 10]);
        $guest = Guest::factory()->create(['event_id' => $event->id, 'plus_ones_allowed' => 2]);

        return [$event, $guest];
    }

    /** G1 */
    public function test_a_guest_can_open_their_invitation_with_the_token(): void
    {
        [, $guest] = $this->invitation();

        $this->getJson("/api/invitations/{$guest->invitation_token}")
            ->assertOk()
            ->assertJsonPath('data.guest.id', $guest->id)
            ->assertJsonPath('data.permissions.rsvp_form', true)
            ->assertJsonPath('data.permissions.ticket', false)
            ->assertJsonStructure(['data' => ['event' => ['title'], 'permissions' => [
                'invitation', 'rsvp_form', 'confirmation', 'manage_rsvp', 'ticket', 'details', 'feedback',
            ]]]);
    }

    public function test_an_unknown_token_is_a_404(): void
    {
        $this->getJson('/api/invitations/does-not-exist')->assertStatus(404);
    }

    /** G2 */
    public function test_a_guest_can_confirm_and_receives_a_ticket(): void
    {
        [, $guest] = $this->invitation();

        $response = $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'guest_count' => 2,
            'dietary_restrictions' => 'Vegetarian',
        ])->assertOk()->assertJsonPath('data.rsvp.status', 'confirmed');

        $this->assertNotNull($response->json('data.ticket.ticket_code'));
        $this->assertDatabaseHas('rsvps', ['guest_id' => $guest->id, 'status' => 'confirmed', 'guest_count' => 2]);
        $this->assertDatabaseHas('tickets', ['event_id' => $guest->event_id]);
    }

    /** §11.2 test 10 — a second RSVP updates the first row, it never creates another */
    public function test_a_second_rsvp_updates_the_same_row(): void
    {
        [, $guest] = $this->invitation();
        $url = "/api/invitations/{$guest->invitation_token}/rsvp";

        $this->postJson($url, ['status' => 'confirmed', 'guest_count' => 1])->assertOk();
        $this->postJson($url, ['status' => 'declined', 'decline_reason' => 'Out of town.'])
            ->assertOk()
            ->assertJsonPath('data.rsvp.status', 'declined');

        $this->assertSame(1, Rsvp::where('guest_id', $guest->id)->count());
        $this->assertDatabaseHas('rsvps', ['guest_id' => $guest->id, 'status' => 'declined']);
    }

    /** §11.2 test 11 — capacity can never be overbooked */
    public function test_an_rsvp_beyond_capacity_is_refused(): void
    {
        $event = Event::factory()->capacity(3)->create();
        $first = Guest::factory()->create(['event_id' => $event->id, 'plus_ones_allowed' => 5]);
        $second = Guest::factory()->create(['event_id' => $event->id, 'plus_ones_allowed' => 5]);

        $this->postJson("/api/invitations/{$first->invitation_token}/rsvp", [
            'status' => 'confirmed', 'guest_count' => 3,
        ])->assertOk();

        $this->postJson("/api/invitations/{$second->invitation_token}/rsvp", [
            'status' => 'confirmed', 'guest_count' => 2,
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['capacity']]);

        $this->assertSame(3, (int) Rsvp::where('event_id', $event->id)->sum('guest_count'));
    }

    public function test_a_guest_cannot_bring_more_plus_ones_than_allowed(): void
    {
        [, $guest] = $this->invitation();   // plus_ones_allowed = 2

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed', 'guest_count' => 5,
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['guest_count']]);
    }

    public function test_rsvp_is_closed_after_the_deadline(): void
    {
        $event = Event::factory()->create(['rsvp_deadline' => now()->subDay()]);
        $guest = Guest::factory()->create(['event_id' => $event->id]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", ['status' => 'confirmed'])
            ->assertStatus(422);
    }

    /** G3 */
    public function test_the_confirmation_endpoint_returns_the_rsvp(): void
    {
        [, $guest] = $this->invitation();
        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", ['status' => 'confirmed']);

        $this->getJson("/api/invitations/{$guest->invitation_token}/rsvp")
            ->assertOk()
            ->assertJsonPath('data.rsvp.status', 'confirmed')
            ->assertJsonPath('data.ticket.is_checked_in', false);
    }

    /** G4 */
    public function test_a_guest_can_cancel_their_rsvp(): void
    {
        [, $guest] = $this->invitation();
        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", ['status' => 'confirmed']);

        $this->deleteJson("/api/invitations/{$guest->invitation_token}/rsvp")->assertOk();

        $this->assertDatabaseMissing('rsvps', ['guest_id' => $guest->id]);
        $this->assertDatabaseMissing('tickets', ['event_id' => $guest->event_id]);
    }

    /** G5 */
    public function test_the_ticket_requires_a_confirmed_rsvp(): void
    {
        [, $guest] = $this->invitation();

        $this->getJson("/api/invitations/{$guest->invitation_token}/ticket")->assertStatus(404);

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", ['status' => 'confirmed']);
        $response = $this->getJson("/api/invitations/{$guest->invitation_token}/ticket")->assertOk();

        $this->assertStringStartsWith('data:image/', $response->json('data.ticket.qr_image'));
    }

    public function test_the_ticket_pdf_downloads(): void
    {
        [, $guest] = $this->invitation();
        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", ['status' => 'confirmed']);

        $response = $this->get("/api/invitations/{$guest->invitation_token}/ticket.pdf");
        $response->assertOk();
        $this->assertStringContainsString('application/pdf', $response->headers->get('content-type'));
    }

    /** G6 */
    public function test_the_calendar_file_is_served_as_ics(): void
    {
        [, $guest] = $this->invitation();

        $response = $this->get("/api/invitations/{$guest->invitation_token}/calendar.ics");
        $response->assertOk();
        $this->assertStringContainsString('text/calendar', $response->headers->get('content-type'));
        $this->assertStringContainsString('BEGIN:VEVENT', $response->getContent());
    }

    public function test_the_public_event_page_is_available_by_slug(): void
    {
        [$event] = $this->invitation();

        $this->getJson("/api/events/{$event->slug}/public")
            ->assertOk()
            ->assertJsonPath('data.rsvp_open', true)
            ->assertJsonPath('data.capacity_remaining', 10);
    }

    /** G7 */
    public function test_feedback_is_refused_before_the_event_is_over(): void
    {
        [, $guest] = $this->invitation();

        $this->postJson("/api/invitations/{$guest->invitation_token}/feedback", ['rating' => 5])
            ->assertStatus(422);
    }

    public function test_feedback_is_accepted_after_the_event_and_stored_once(): void
    {
        $event = Event::factory()->past()->create();
        $guest = Guest::factory()->create(['event_id' => $event->id]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/feedback", [
            'rating' => 5, 'comment' => 'Great event!', 'would_recommend' => true,
        ])->assertOk()->assertJsonPath('data.rating', 5);

        // Submitting again updates the same row (unique event+guest).
        $this->postJson("/api/invitations/{$guest->invitation_token}/feedback", ['rating' => 4])->assertOk();

        $this->assertSame(1, \App\Models\Feedback::where('event_id', $event->id)->count());
        $this->assertDatabaseHas('feedback', ['guest_id' => $guest->id, 'rating' => 4]);
    }

    public function test_feedback_rating_is_validated(): void
    {
        $event = Event::factory()->past()->create();
        $guest = Guest::factory()->create(['event_id' => $event->id]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/feedback", ['rating' => 9])
            ->assertStatus(422)->assertJsonStructure(['errors' => ['rating']]);
    }
}
