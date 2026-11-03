<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Role;
use App\Models\Rsvp;
use App\Models\Ticket;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class OrganizerEventTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->organizer = User::factory()->organizer()->create();
    }

    public function test_organizer_dashboard_returns_totals(): void
    {
        Event::factory()->count(2)->create(['organizer_id' => $this->organizer->id]);

        $this->actingAs($this->organizer)->getJson('/api/organizer/dashboard')
            ->assertOk()
            ->assertJsonPath('data.totals.events', 2);
    }

    public function test_organizer_only_sees_their_own_events_in_the_list(): void
    {
        Event::factory()->create(['organizer_id' => $this->organizer->id]);
        Event::factory()->create();   // belongs to someone else

        $this->actingAs($this->organizer)->getJson('/api/organizer/events')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    public function test_organizer_can_create_and_publish_an_event(): void
    {
        $created = $this->actingAs($this->organizer)->postJson('/api/organizer/events', [
            'title' => 'Annual Gala 2026',
            'starts_at' => now()->addDays(10)->toDateTimeString(),
            'venue_name' => 'Grand Ballroom',
            'capacity' => 120,
        ])->assertStatus(201)->json('data');

        $this->assertSame('draft', $created['status']);
        $this->assertSame('annual-gala-2026', $created['slug']);

        $this->actingAs($this->organizer)->postJson("/api/organizer/events/{$created['id']}/publish")
            ->assertOk()->assertJsonPath('data.status', 'published');
    }

    public function test_event_creation_validates_dates_and_title(): void
    {
        $this->actingAs($this->organizer)->postJson('/api/organizer/events', [
            'title' => 'x',
            'starts_at' => now()->subDay()->toDateTimeString(),
            'ends_at' => now()->subDays(2)->toDateTimeString(),
        ])->assertStatus(422)->assertJsonStructure(['errors' => ['title', 'ends_at']]);
    }

    /** §11.2 test 9 — organizer A cannot touch organizer B's event */
    public function test_an_organizer_cannot_access_another_organizers_event(): void
    {
        $other = User::factory()->organizer()->create();
        $event = Event::factory()->create(['organizer_id' => $other->id]);

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}")->assertStatus(403);
        $this->actingAs($this->organizer)->putJson("/api/organizer/events/{$event->id}", ['title' => 'Hijacked'])->assertStatus(403);
        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/guests")->assertStatus(403);
        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/rsvps")->assertStatus(403);
    }

    public function test_admin_bypasses_ownership(): void
    {
        $admin = User::factory()->admin()->create();
        $event = Event::factory()->create();

        $this->actingAs($admin)->getJson("/api/organizer/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $event->id);
    }

    public function test_organizer_can_manage_guests(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $guest = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$event->id}/guests", ['name' => 'Juan Dela Cruz', 'email' => 'juan@gmail.com'])
            ->assertStatus(201)->json('data');

        $this->assertNotEmpty($guest['invitation_token']);
        $this->assertSame(48, strlen($guest['invitation_token']));

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/guests")
            ->assertOk()->assertJsonPath('meta.total', 1);

        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$event->id}/guests/{$guest['id']}", ['name' => 'Juan D. Cruz'])
            ->assertOk()->assertJsonPath('data.name', 'Juan D. Cruz');

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$event->id}/guests/{$guest['id']}")->assertOk();
    }

    public function test_a_guest_belonging_to_another_event_is_not_reachable(): void
    {
        $eventA = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $eventB = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $guestOfB = Guest::factory()->create(['event_id' => $eventB->id]);

        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$eventA->id}/guests/{$guestOfB->id}", ['name' => 'Nope'])
            ->assertStatus(404);
    }

    public function test_csv_import_preview_and_confirm(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $csv = "Name,Email,Phone,Group,Plus Ones\n"
            ."Maria Santos,maria@gmail.com,09171234567,Family,2\n"
            ."Pedro Reyes,pedro@gmail.com,,Friends,0\n";

        $preview = $this->actingAs($this->organizer)->post("/api/organizer/events/{$event->id}/guests/import", [
            'file' => UploadedFile::fake()->createWithContent('guests.csv', $csv),
            'step' => 'preview',
        ])->assertOk()->json('data');

        $this->assertSame(2, $preview['total_rows']);
        $this->assertSame('Maria Santos', $preview['preview'][0]['name']);
        $this->assertSame(['upload', 'map', 'preview', 'confirm'], $preview['steps']);

        $result = $this->actingAs($this->organizer)->post("/api/organizer/events/{$event->id}/guests/import", [
            'file' => UploadedFile::fake()->createWithContent('guests.csv', $csv),
        ])->assertOk()->json('data');

        $this->assertSame(2, $result['imported']);
        $this->assertSame(0, $result['skipped']);
        $this->assertDatabaseHas('guests', ['event_id' => $event->id, 'email' => 'maria@gmail.com']);
    }

    public function test_csv_import_skips_duplicate_emails(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        Guest::factory()->create(['event_id' => $event->id, 'email' => 'maria@gmail.com']);

        $csv = "Name,Email\nMaria Santos,maria@gmail.com\nPedro Reyes,pedro@gmail.com\n";

        $result = $this->actingAs($this->organizer)->post("/api/organizer/events/{$event->id}/guests/import", [
            'file' => UploadedFile::fake()->createWithContent('guests.csv', $csv),
        ])->assertOk()->json('data');

        $this->assertSame(1, $result['imported']);
        $this->assertSame(1, $result['skipped']);
    }

    public function test_invitations_can_be_sent_and_shared(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        Guest::factory()->count(3)->create(['event_id' => $event->id]);

        $sent = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$event->id}/invitations/send", ['all' => true])
            ->assertOk()->json('data');

        $this->assertSame(3, $sent['sent']);
        $this->assertArrayHasKey('url', $sent['invitations'][0]);

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$event->id}/invitations/share")
            ->assertOk()->assertJsonPath('data.guests_invited', 3);
    }

    public function test_rsvp_tracking_lists_and_updates_responses(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $guest = Guest::factory()->create(['event_id' => $event->id]);
        $rsvp = Rsvp::factory()->declined()->create(['event_id' => $event->id, 'guest_id' => $guest->id]);

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/rsvps")
            ->assertOk()->assertJsonPath('meta.total', 1);

        $this->actingAs($this->organizer)
            ->patchJson("/api/organizer/events/{$event->id}/rsvps/{$rsvp->id}", ['status' => 'confirmed', 'guest_count' => 2])
            ->assertOk()->assertJsonPath('data.status', 'confirmed');

        // Confirming from the organizer side issues the ticket too.
        $this->assertDatabaseHas('tickets', ['event_id' => $event->id]);
    }

    public function test_event_reports_and_feedback_are_returned(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $guest = Guest::factory()->create(['event_id' => $event->id]);
        Rsvp::factory()->seats(2)->create(['event_id' => $event->id, 'guest_id' => $guest->id]);
        Ticket::factory()->create(['event_id' => $event->id, 'rsvp_id' => Rsvp::where('event_id', $event->id)->first()->id]);

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/reports")
            ->assertOk()
            ->assertJsonPath('data.summary.rsvps.expected_attendees', 2)
            ->assertJsonPath('data.summary.attendance.tickets_issued', 1);

        $this->actingAs($this->organizer)->getJson("/api/organizer/events/{$event->id}/feedback")
            ->assertOk()->assertJsonStructure(['data', 'meta']);
    }

    public function test_organizer_can_list_global_and_own_themes_and_templates(): void
    {
        $this->actingAs($this->organizer)->getJson('/api/organizer/themes')->assertOk();
        $this->actingAs($this->organizer)->getJson('/api/organizer/templates')->assertOk();
    }

    public function test_organizer_can_save_a_custom_theme_and_apply_it_to_an_event(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $theme = $this->actingAs($this->organizer)->postJson('/api/organizer/themes', [
            'name' => 'My Rustic Theme',
            'colors' => ['primary' => '#0A5C3F'],
            'event_id' => $event->id,
        ])->assertStatus(201)->json('data');

        $this->assertSame('organizer', $theme['scope']);
        $this->assertDatabaseHas('events', ['id' => $event->id, 'theme_id' => $theme['id']]);
    }

    public function test_guests_cannot_reach_organizer_endpoints(): void
    {
        $guest = User::factory()->guest()->create();

        $this->actingAs($guest)->getJson('/api/organizer/events')->assertStatus(403);
    }
}
