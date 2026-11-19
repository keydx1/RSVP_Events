<?php

namespace Tests\Feature;

use App\Models\AttendanceResponse;
use App\Models\Event;
use App\Models\Guest;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AttendanceResponseTest extends TestCase
{
    use RefreshDatabase;

    private function eventWithGuest(): array
    {
        $event = Event::factory()->create();
        $guest = Guest::factory()->create(['event_id' => $event->id]);

        return [$event, $guest];
    }

    public function test_a_guest_confirms_attendance_from_their_personal_link(): void
    {
        [$event, $guest] = $this->eventWithGuest();

        $this->postJson("/api/invitations/{$guest->invitation_token}/attendance", [
            'name' => 'Ana Cruz',
            'status' => 'attending',
        ])
            ->assertCreated()
            ->assertJsonPath('data.attendee_name', 'Ana Cruz')
            ->assertJsonPath('data.status', 'attending')
            ->assertJsonPath('data.reason', null);

        $this->assertDatabaseHas('attendance_responses', [
            'event_id' => $event->id,
            'guest_id' => $guest->id,
            'status' => 'attending',
        ]);

        $this->assertNotNull(AttendanceResponse::first()->submitted_at);
    }

    public function test_anyone_can_confirm_through_the_public_share_link(): void
    {
        $event = Event::factory()->create();

        $this->postJson("/api/events/{$event->slug}/public/attendance", [
            'name' => 'Walk-in Guest',
            'status' => 'attending',
        ])->assertCreated();

        $this->assertDatabaseHas('attendance_responses', [
            'event_id' => $event->id,
            'guest_id' => null,
            'attendee_name' => 'Walk-in Guest',
        ]);
    }

    public function test_a_reason_is_required_when_the_attendee_cannot_make_it(): void
    {
        [, $guest] = $this->eventWithGuest();
        $url = "/api/invitations/{$guest->invitation_token}/attendance";

        $this->postJson($url, ['name' => 'Ana Cruz', 'status' => 'not_attending'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['reason']]);

        $this->assertSame(0, AttendanceResponse::count());

        $this->postJson($url, [
            'name' => 'Ana Cruz',
            'status' => 'not_attending',
            'reason' => 'Out of the country.',
        ])
            ->assertCreated()
            ->assertJsonPath('data.reason', 'Out of the country.');
    }

    public function test_the_companion_count_is_optional_and_blank_means_alone(): void
    {
        [, $guest] = $this->eventWithGuest();
        $url = "/api/invitations/{$guest->invitation_token}/attendance";

        // No companion_count at all: the submission still works and stores 0.
        $this->postJson($url, ['name' => 'Ana Cruz', 'status' => 'attending'])
            ->assertCreated()
            ->assertJsonPath('data.companion_count', 0);

        $this->postJson($url, [
            'name' => 'Ana Cruz',
            'status' => 'attending',
            'companion_count' => 3,
        ])
            ->assertCreated()
            ->assertJsonPath('data.companion_count', 3);

        $this->assertDatabaseHas('attendance_responses', [
            'event_id' => $guest->event_id,
            'name_key' => 'ana cruz',
            'companion_count' => 3,
        ]);

        // Declines never carry companions.
        $this->postJson($url, [
            'name' => 'Ana Cruz',
            'status' => 'not_attending',
            'reason' => 'Plans changed.',
            'companion_count' => 2,
        ])
            ->assertCreated()
            ->assertJsonPath('data.companion_count', 0);
    }

    public function test_the_name_is_required(): void
    {
        [, $guest] = $this->eventWithGuest();

        $this->postJson("/api/invitations/{$guest->invitation_token}/attendance", [
            'name' => '',
            'status' => 'attending',
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['name']]);
    }

    public function test_a_repeat_submission_updates_the_same_attendee(): void
    {
        [, $guest] = $this->eventWithGuest();
        $url = "/api/invitations/{$guest->invitation_token}/attendance";

        $this->postJson($url, ['name' => 'Ana Cruz', 'status' => 'attending'])->assertCreated();
        $this->postJson($url, [
            'name' => '  ana   cruz ',
            'status' => 'not_attending',
            'reason' => 'Plans changed.',
        ])->assertCreated();

        $this->assertSame(1, AttendanceResponse::count());
        $this->assertDatabaseHas('attendance_responses', [
            'event_id' => $guest->event_id,
            'status' => 'not_attending',
            'reason' => 'Plans changed.',
        ]);
    }

    public function test_the_organizer_sees_summary_and_both_lists(): void
    {
        $this->seed(RoleSeeder::class);
        $organizer = User::factory()->organizer()->create();
        $event = Event::factory()->create(['organizer_id' => $organizer->id]);

        AttendanceResponse::create([
            'event_id' => $event->id,
            'attendee_name' => 'Ana Cruz',
            'name_key' => 'ana cruz',
            'status' => 'attending',
            'submitted_at' => now(),
        ]);
        AttendanceResponse::create([
            'event_id' => $event->id,
            'attendee_name' => 'Ben Reyes',
            'name_key' => 'ben reyes',
            'status' => 'not_attending',
            'reason' => 'Out of the country.',
            'submitted_at' => now(),
        ]);

        $this->actingAs($organizer)
            ->getJson("/api/organizer/events/{$event->id}/attendance")
            ->assertOk()
            ->assertJsonPath('data.summary.total', 2)
            ->assertJsonPath('data.summary.attending', 1)
            ->assertJsonPath('data.summary.not_attending', 1)
            ->assertJsonCount(1, 'data.attending')
            ->assertJsonCount(1, 'data.not_attending')
            ->assertJsonPath('data.not_attending.0.reason', 'Out of the country.');
    }

    public function test_another_organizer_cannot_read_the_responses(): void
    {
        $this->seed(RoleSeeder::class);
        $owner = User::factory()->organizer()->create();
        $other = User::factory()->organizer()->create();
        $event = Event::factory()->create(['organizer_id' => $owner->id]);

        $this->actingAs($other)
            ->getJson("/api/organizer/events/{$event->id}/attendance")
            ->assertForbidden();
    }
}
