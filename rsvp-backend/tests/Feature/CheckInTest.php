<?php

namespace Tests\Feature;

use App\Enums\CheckInResult;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\Ticket;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CheckInTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    private Event $event;

    private Ticket $ticket;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        $this->organizer = User::factory()->organizer()->create();
        $this->event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $guest = Guest::factory()->create(['event_id' => $this->event->id]);
        $rsvp = Rsvp::factory()->create(['event_id' => $this->event->id, 'guest_id' => $guest->id]);
        $this->ticket = Ticket::factory()->create(['event_id' => $this->event->id, 'rsvp_id' => $rsvp->id]);
    }

    public function test_a_valid_ticket_checks_in_successfully(): void
    {
        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/check-in", ['ticket_code' => $this->ticket->ticket_code])
            ->assertOk()
            ->assertJsonPath('data.check_in.result', 'success')
            ->assertJsonPath('data.attendance.checked_in', 1);

        $this->assertNotNull($this->ticket->fresh()->checked_in_at);
    }

    /** §11.2 test 12 — duplicate QR scan is recorded but the count does not double */
    public function test_a_duplicate_scan_is_flagged_and_does_not_inflate_attendance(): void
    {
        $url = "/api/organizer/events/{$this->event->id}/check-in";

        $this->actingAs($this->organizer)->postJson($url, ['ticket_code' => $this->ticket->ticket_code])->assertOk();

        $this->actingAs($this->organizer)->postJson($url, ['ticket_code' => $this->ticket->ticket_code])
            ->assertOk()
            ->assertJsonPath('data.check_in.result', 'duplicate')
            ->assertJsonPath('data.attendance.checked_in', 1)
            ->assertJsonPath('data.attendance.duplicates', 1);

        $this->assertSame(2, CheckIn::where('event_id', $this->event->id)->count());
        $this->assertSame(1, CheckIn::where('event_id', $this->event->id)->where('result', CheckInResult::SUCCESS->value)->count());
    }

    public function test_an_unknown_code_is_recorded_as_invalid(): void
    {
        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/check-in", ['ticket_code' => 'NOPE-0000'])
            ->assertStatus(422)
            ->assertJsonPath('data.result', 'invalid');
    }

    public function test_scanning_is_case_insensitive(): void
    {
        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/check-in", [
                'ticket_code' => strtolower($this->ticket->ticket_code),
            ])
            ->assertOk()
            ->assertJsonPath('data.check_in.result', 'success');
    }

    public function test_a_check_in_can_be_undone(): void
    {
        $url = "/api/organizer/events/{$this->event->id}/check-in";

        $checkIn = $this->actingAs($this->organizer)
            ->postJson($url, ['ticket_code' => $this->ticket->ticket_code])
            ->assertOk()->json('data.check_in');

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$this->event->id}/check-in/{$checkIn['id']}")
            ->assertOk()
            ->assertJsonPath('data.attendance.checked_in', 0);

        $this->assertNull($this->ticket->fresh()->checked_in_at);
    }

    public function test_the_live_counter_lists_recent_scans(): void
    {
        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/check-in", ['ticket_code' => $this->ticket->ticket_code]);

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$this->event->id}/check-in")
            ->assertOk()
            ->assertJsonPath('data.attendance.checked_in', 1)
            ->assertJsonCount(1, 'data.recent');
    }

    public function test_check_in_requires_authentication(): void
    {
        $this->postJson("/api/organizer/events/{$this->event->id}/check-in", ['ticket_code' => $this->ticket->ticket_code])
            ->assertStatus(401);
    }
}
