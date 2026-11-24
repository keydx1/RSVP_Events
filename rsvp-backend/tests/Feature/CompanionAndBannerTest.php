<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * The ticket's headline workflow: enable plus-ones, collect companions during
 * RSVP, count and seat the whole party, and publish the custom banner on the
 * guest's invitation link.
 */
class CompanionAndBannerTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    private Event $event;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('public');
        $this->organizer = User::factory()->organizer()->create();
        $this->event = Event::factory()->create([
            'organizer_id' => $this->organizer->id,
            'status' => 'published',
            'starts_at' => now()->addMonth(),
            'ends_at' => now()->addMonth()->addHours(3),
        ]);
    }

    private function enablePlusOnes(int $max = 2): void
    {
        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}", [
                'plus_ones_enabled' => true,
                'max_companions' => $max,
            ])
            ->assertOk()
            ->assertJsonPath('data.plus_ones_enabled', true)
            ->assertJsonPath('data.max_companions', $max);
    }

    public function test_a_guest_registers_named_companions_and_they_count_as_attendees(): void
    {
        $this->enablePlusOnes(2);

        // Allowance 0 means "use the event policy" (max 2 set above).
        $guest = Guest::factory()->create([
            'event_id' => $this->event->id,
            'plus_ones_allowed' => 0,
        ]);

        $response = $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'companions' => [
                ['name' => 'Maria Santos', 'email' => 'maria@example.com'],
                ['name' => 'Pedro Reyes', 'dietary_restrictions' => 'Vegetarian'],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('data.rsvp.status', 'confirmed')
            ->assertJsonCount(2, 'data.rsvp.companions')
            // One guest + two companions = three seats and three attendees.
            ->assertJsonPath('data.rsvp.guest_count', 3);

        $this->assertDatabaseHas('rsvp_companions', [
            'event_id' => $this->event->id,
            'guest_id' => $guest->id,
            'name' => 'Maria Santos',
        ]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$this->event->id}/rsvps/summary")
            ->assertOk()
            ->assertJsonPath('data.attending_seats', 3);

        // Seating reserves one consecutive seat per person, companions included.
        $table = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/tables", [
                'name' => 'Family Table',
                'capacity' => 6,
                'shape' => 'round',
            ])
            ->assertCreated()
            ->json('data.tables.0');

        $state = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/seating/assignments", [
                'guest_id' => $guest->id,
                'seating_table_id' => $table['id'],
            ])
            ->assertOk()
            ->json('data');

        $this->assertSame(3, $state['tables'][0]['occupied_seats']);
        $this->assertCount(3, $state['tables'][0]['people']);
        $this->assertSame('Maria Santos', $state['tables'][0]['people'][1]['name']);
        $this->assertSame(2, $state['tables'][0]['people'][1]['seat_number']);
        $this->assertSame('companion', $state['tables'][0]['people'][1]['kind']);
    }

    public function test_a_guest_can_bring_unnamed_companions_by_count_only(): void
    {
        $this->enablePlusOnes(2);
        $guest = Guest::factory()->create([
            'event_id' => $this->event->id,
            'plus_ones_allowed' => 0,
        ]);

        // No names at all — just "two people are coming with me".
        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'companion_count' => 2,
        ])
            ->assertOk()
            ->assertJsonPath('data.rsvp.guest_count', 3)
            ->assertJsonCount(0, 'data.rsvp.companions');

        $this->assertDatabaseHas('rsvps', [
            'guest_id' => $guest->id,
            'guest_count' => 3,
        ]);
    }

    public function test_the_companion_count_is_optional(): void
    {
        $this->enablePlusOnes(2);
        $guest = Guest::factory()->create([
            'event_id' => $this->event->id,
            'plus_ones_allowed' => 0,
        ]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'companion_count' => 0,
        ])
            ->assertOk()
            ->assertJsonPath('data.rsvp.guest_count', 1)
            ->assertJsonCount(0, 'data.rsvp.companions');
    }

    public function test_a_companion_count_beyond_the_limit_is_rejected(): void
    {
        $this->enablePlusOnes(1);
        $guest = Guest::factory()->create([
            'event_id' => $this->event->id,
            'plus_ones_allowed' => 0,
        ]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'companion_count' => 2,
        ])->assertStatus(422)->assertJsonValidationErrors('companion_count');
    }

    public function test_companions_beyond_the_event_limit_are_rejected(): void
    {
        $this->enablePlusOnes(1);
        $guest = Guest::factory()->create(['event_id' => $this->event->id]);

        $this->postJson("/api/invitations/{$guest->invitation_token}/rsvp", [
            'status' => 'confirmed',
            'companions' => [['name' => 'Ana Cruz'], ['name' => 'Luis Cruz']],
        ])->assertStatus(422)->assertJsonValidationErrors('companions');
    }

    public function test_the_organizer_can_add_and_remove_a_companion(): void
    {
        $this->enablePlusOnes(2);
        $guest = Guest::factory()->create(['event_id' => $this->event->id]);

        $added = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/guests/{$guest->id}/companions", [
                'name' => 'Maria Santos',
                'phone' => '09171234567',
            ])
            ->assertCreated()
            ->json('data');

        $this->assertCount(1, $added['companions']);
        $companionId = $added['companions'][0]['id'];

        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/events/{$this->event->id}/companions/{$companionId}", [
                'name' => 'Maria S. Santos',
            ])
            ->assertOk()
            ->assertJsonPath('data.companions.0.name', 'Maria S. Santos');

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/events/{$this->event->id}/companions/{$companionId}")
            ->assertOk();

        $this->assertDatabaseMissing('rsvp_companions', ['id' => $companionId]);
    }

    public function test_a_saved_banner_appears_on_the_public_invitation(): void
    {
        $this->actingAs($this->organizer)
            ->post("/api/organizer/events/{$this->event->id}/banner", [
                'image' => UploadedFile::fake()->image('banner.jpg', 1600, 600),
                'title' => 'Ana & Miguel',
                'subtitle' => 'Save the date',
                'font' => 'classic-wedding',
                'align' => 'center',
                'focus_x' => 40,
                'focus_y' => 60,
                'zoom' => 1.2,
                'height' => 340,
                'colors' => ['bg' => '#102030', 'ink' => '#FFFFFF'],
            ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.banner.title', 'Ana & Miguel')
            ->assertJsonPath('data.banner.focus_x', 40)
            ->assertJsonPath('data.banner.height', 340);

        $event = $this->event->fresh();
        $this->assertStringStartsWith("banners/{$this->organizer->id}/", (string) $event->banner_path);
        Storage::disk('public')->assertExists($event->banner_path);

        $guest = Guest::factory()->create(['event_id' => $this->event->id]);

        $this->getJson("/api/invitations/{$guest->invitation_token}")
            ->assertOk()
            ->assertJsonPath('data.event.banner.title', 'Ana & Miguel')
            ->assertJsonPath('data.event.banner.url', '/api/media/'.$event->banner_path)
            ->assertJsonPath('data.event.banner_path', $event->banner_path);
    }

    public function test_a_banner_carries_a_freeform_element_layer(): void
    {
        $response = $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/banner", [
                'title' => 'Ana & Miguel',
                'elements' => [
                    [
                        'id' => 'text-1',
                        'type' => 'text',
                        'x' => 10,
                        'y' => 60,
                        'w' => 80,
                        'h' => 12,
                        'text' => 'See you there',
                        'font' => 'classic-wedding',
                        'font_size' => 5,
                        'color' => '#F7F3E8',
                        'align' => 'center',
                        'weight' => 'bold',
                        'italic' => true,
                        'z' => 2,
                    ],
                    [
                        'id' => 'sticker-1',
                        'type' => 'sticker',
                        'x' => 45,
                        'y' => 74,
                        'w' => 10,
                        'h' => 10,
                        'sticker' => '✨',
                        'color' => '#C8A96A',
                        'z' => 3,
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonCount(2, 'data.banner.elements')
            ->assertJsonPath('data.banner.elements.0.text', 'See you there')
            ->assertJsonPath('data.banner.elements.1.sticker', '✨');

        $this->assertSame('bold', $response->json('data.banner.elements.0.weight'));

        // The guest invitation renders the same saved layer.
        $guest = Guest::factory()->create(['event_id' => $this->event->id]);

        $this->getJson("/api/invitations/{$guest->invitation_token}")
            ->assertOk()
            ->assertJsonPath('data.event.banner.elements.0.text', 'See you there');
    }

    public function test_a_banner_rejects_unsupported_element_types(): void
    {
        $this->actingAs($this->organizer)
            ->postJson("/api/organizer/events/{$this->event->id}/banner", [
                'elements' => [
                    ['id' => 'img-1', 'type' => 'image', 'x' => 0, 'y' => 0, 'w' => 10, 'h' => 10],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('elements.0.type');
    }
}
