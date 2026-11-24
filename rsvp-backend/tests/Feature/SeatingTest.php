<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Models\SeatingAssignment;
use App\Models\SeatingTable;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeatingTest extends TestCase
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

    private function addGuest(string $name = 'Juan Dela Cruz'): array
    {
        return $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/guests", ['name' => $name])
            ->assertStatus(201)
            ->json('data');
    }

    private function addTable(int $capacity = 4, string $name = 'Table 1', ?string $number = null): array
    {
        return $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/tables", [
                'number' => $number,
                'name' => $name,
                'capacity' => $capacity,
            ])
            ->assertStatus(201)
            ->json('data.tables.0');
    }

    /* ── Guest numbering ─────────────────────────────────────────────── */

    public function test_guest_numbers_are_generated_sequentially_per_event(): void
    {
        $first = $this->addGuest('Ana Garcia');
        $second = $this->addGuest('Maria Santos');

        $this->assertSame('G-001', $first['guest_number']);
        $this->assertSame('G-002', $second['guest_number']);

        // A different event starts its own sequence at G-001.
        $otherEvent = Event::factory()->create(['organizer_id' => $this->organizer->id]);
        $otherGuest = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$otherEvent->id}/guests", ['name' => 'Pedro Reyes'])
            ->assertStatus(201)->json('data');

        $this->assertSame('G-001', $otherGuest['guest_number']);
    }

    public function test_editing_a_guest_keeps_their_number(): void
    {
        $guest = $this->addGuest();

        $updated = $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}/guests/{$guest['id']}", ['name' => 'Renamed Guest'])
            ->assertOk()->json('data');

        $this->assertSame($guest['guest_number'], $updated['guest_number']);
    }

    public function test_imported_guests_receive_numbers(): void
    {
        $csv = "Name,Email\nMaria Santos,maria@gmail.com\nPedro Reyes,pedro@gmail.com\n";

        $this->actingAs($this->organizer)
            ->post("/api/organizer/events/{$this->event->id}/guests/import", [
                'file' => \Illuminate\Http\UploadedFile::fake()->createWithContent('guests.csv', $csv),
            ])
            ->assertOk();

        $this->assertEqualsCanonicalizing(
            ['G-001', 'G-002'],
            Guest::where('event_id', $this->event->id)->pluck('guest_number')->all(),
        );
    }

    /* ── Tables ──────────────────────────────────────────────────────── */

    public function test_organizer_can_create_edit_and_delete_tables(): void
    {
        $table = $this->addTable(6, 'Head Table', '12');

        $this->assertSame('12', $table['number']);
        $this->assertSame('Head Table', $table['name']);
        $this->assertSame(6, $table['capacity']);

        $updated = $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}/seating/tables/{$table['id']}", [
                'number' => '14',
                'name' => 'VIP Table',
                'capacity' => 8,
            ])
            ->assertOk()->json('data.tables.0');

        $this->assertSame('14', $updated['number']);
        $this->assertSame('VIP Table', $updated['name']);
        $this->assertSame(8, $updated['capacity']);

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$this->event->id}/seating/tables/{$table['id']}")
            ->assertOk()
            ->assertJsonPath('data.overview.total_tables', 0);

        $this->assertDatabaseMissing('seating_tables', ['id' => $table['id']]);
    }

    public function test_capacity_cannot_be_reduced_below_the_seated_guests(): void
    {
        $table = $this->addTable(4);

        foreach (['Ana Garcia', 'Maria Santos'] as $name) {
            $guest = $this->addGuest($name);
            $this->actingAs($this->organizer)
                ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                    'guest_id' => $guest['id'],
                    'seating_table_id' => $table['id'],
                ])->assertOk();
        }

        // Two guests are seated, so one seat is no longer a valid capacity.
        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}/seating/tables/{$table['id']}", ['capacity' => 1])
            ->assertStatus(422);

        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}/seating/tables/{$table['id']}", ['capacity' => 2])
            ->assertOk();
    }

    /* ── Assignments ─────────────────────────────────────────────────── */

    public function test_assigning_picks_the_next_free_seat(): void
    {
        $table = $this->addTable(4);
        $first = $this->addGuest('Ana Garcia');
        $second = $this->addGuest('Maria Santos');

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $first['id'],
                'seating_table_id' => $table['id'],
            ])->assertOk();

        $state = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $second['id'],
                'seating_table_id' => $table['id'],
            ])->assertOk()->json('data');

        $seats = collect($state['tables'][0]['assignments'])->pluck('seat_number', 'guest_id');
        $this->assertSame(1, $seats[$first['id']]);
        $this->assertSame(2, $seats[$second['id']]);
    }

    public function test_moving_a_guest_updates_the_existing_assignment(): void
    {
        $table = $this->addTable(4);
        $guest = $this->addGuest();

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $guest['id'],
                'seating_table_id' => $table['id'],
            ])->assertOk();

        $state = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $guest['id'],
                'seating_table_id' => $table['id'],
                'seat_number' => 4,
            ])->assertOk()->json('data');

        $this->assertSame(1, SeatingAssignment::where('guest_id', $guest['id'])->count());
        $this->assertSame(4, SeatingAssignment::where('guest_id', $guest['id'])->value('seat_number'));
        $this->assertSame(1, count($state['tables'][0]['assignments']));
    }

    public function test_another_guest_cannot_take_an_occupied_seat(): void
    {
        $table = $this->addTable(4);
        $first = $this->addGuest('Ana Garcia');
        $second = $this->addGuest('Maria Santos');

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $first['id'],
                'seating_table_id' => $table['id'],
                'seat_number' => 1,
            ])->assertOk();

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $second['id'],
                'seating_table_id' => $table['id'],
                'seat_number' => 1,
            ])->assertStatus(422);
    }

    public function test_a_confirmed_party_occupies_multiple_seats_and_respects_capacity(): void
    {
        $table = $this->addTable(3, 'Table 3');
        $party = $this->addGuest('Family Reyes');
        $solo = $this->addGuest('Pedro Reyes');

        Rsvp::factory()->seats(2)->create(['event_id' => $this->event->id, 'guest_id' => $party['id']]);

        // The two-person party books seats 1–2 and leaves only one free seat.
        $state = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $party['id'],
                'seating_table_id' => $table['id'],
            ])->assertOk()->json('data');

        $this->assertSame(2, $state['tables'][0]['occupied_seats']);
        $this->assertSame(1, $state['tables'][0]['available_seats']);

        // A guest with two confirmed companions no longer fits.
        Rsvp::factory()->seats(3)->create(['event_id' => $this->event->id, 'guest_id' => $solo['id']]);

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $solo['id'],
                'seating_table_id' => $table['id'],
            ])->assertStatus(422);

        // Downgrading that RSVP to one person makes the remaining seat usable.
        Rsvp::where('guest_id', $solo['id'])->update(['guest_count' => 1]);

        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $solo['id'],
                'seating_table_id' => $table['id'],
            ])->assertOk()
            ->assertJsonPath('data.overview.occupied_seats', 3)
            ->assertJsonPath('data.overview.available_seats', 0)
            ->assertJsonPath('data.overview.fully_occupied_tables', 1);
    }

    public function test_unassigning_and_deleting_a_table_return_guests_to_the_unassigned_list(): void
    {
        $table = $this->addTable(4);
        $first = $this->addGuest('Ana Garcia');
        $second = $this->addGuest('Maria Santos');

        foreach ([$first, $second] as $guest) {
            $this->actingAs($this->organizer)
                ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                    'guest_id' => $guest['id'],
                    'seating_table_id' => $table['id'],
                ])->assertOk();
        }

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/seating")
            ->assertOk()
            ->assertJsonPath('data.overview.assigned_guests', 2)
            ->assertJsonPath('data.overview.unassigned_guests', 0)
            ->assertJsonPath('data.overview.utilization', 50);

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$this->event->id}/seating/assignments/{$first['id']}")
            ->assertOk()
            ->assertJsonPath('data.overview.assigned_guests', 1)
            ->assertJsonPath('data.overview.unassigned_guests', 1);

        // Deleting the table cascades its assignments as well.
        $state = $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$this->event->id}/seating/tables/{$table['id']}")
            ->assertOk()->json('data');

        $this->assertSame(0, $state['overview']['assigned_guests']);
        $this->assertSame(2, $state['overview']['unassigned_guests']);
        $this->assertSame(0, SeatingAssignment::where('event_id', $this->event->id)->count());
    }

    public function test_seating_is_scoped_to_the_event_owner(): void
    {
        $other = User::factory()->organizer()->create();
        $foreignTable = SeatingTable::create([
            'event_id' => Event::factory()->create(['organizer_id' => $other->id])->id,
            'name' => 'Secret Table',
            'capacity' => 4,
        ]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/seating")
            ->assertOk();

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$foreignTable->event_id}/seating")
            ->assertStatus(403);

        $guestUser = User::factory()->guest()->create();
        $this->actingAs($guestUser)
            ->getJson("/api/organizer/events/{$this->event->id}/seating")
            ->assertStatus(403);
    }
}
