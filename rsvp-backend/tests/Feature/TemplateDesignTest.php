<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Template;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class TemplateDesignTest extends TestCase
{
    use RefreshDatabase;

    private User $organizer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        Storage::fake('public');
        $this->organizer = User::factory()->organizer()->create();
    }

    /** A complete designer payload, matching what the frontend sends. */
    private function design(string $path, array $overrides = []): array
    {
        return [
            'preset' => 'garden',
            'headline' => 'Ana & Miguel',
            'subtitle' => 'You are invited',
            'message' => 'Join us for a celebration.',
            'footer' => 'See you there.',
            'palette' => [
                'bg' => '#F3F7F1',
                'ink' => '#1B2A22',
                'muted' => '#5E6E63',
                'primary' => '#0E7B54',
                'accent' => '#C8A96A',
            ],
            'font' => 'classic-wedding',
            'align' => 'center',
            'ornament' => 'frame',
            'orientation' => 'landscape',
            'photo' => [
                'path' => $path,
                'fit' => 'contain',
                'position_x' => 30,
                'position_y' => 70,
                'zoom' => 1.5,
            ],
            ...$overrides,
        ];
    }

    public function test_organizer_can_upload_and_read_back_a_photo(): void
    {
        $upload = $this->actingAs($this->organizer)
            ->post('/api/organizer/templates/photo', [
                'photo' => UploadedFile::fake()->image('invite.jpg', 1200, 900),
            ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->json('data');

        $this->assertStringStartsWith("templates/{$this->organizer->id}/", $upload['path']);
        $this->assertSame('/api/media/'.$upload['path'], $upload['url']);
        Storage::disk('public')->assertExists($upload['path']);

        // The invitation page (and the app's <img> tags) load it from here.
        $this->get($upload['url'])->assertOk();
    }

    public function test_saving_a_template_persists_orientation_and_photo(): void
    {
        $path = 'templates/'.$this->organizer->id.'/hero.jpg';
        Storage::disk('public')->put($path, 'fake-image');

        $response = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Landscape invite',
                'design' => $this->design($path),
            ])
            ->assertCreated()
            ->assertJsonPath('data.orientation', 'landscape')
            ->assertJsonPath('data.photo_path', $path);

        $template = $response->json('data');
        $this->assertSame('landscape', $template['design']['orientation']);
        $this->assertSame($path, $template['design']['photo']['path']);
        $this->assertSame('/api/media/'.$path, $template['design']['photo']['url']);
        $this->assertSame('contain', $template['design']['photo']['fit']);
        $this->assertEquals(30, $template['design']['photo']['position_x']);
        $this->assertEquals(70, $template['design']['photo']['position_y']);
        $this->assertEquals(1.5, $template['design']['photo']['zoom']);

        $this->assertDatabaseHas('templates', [
            'id' => $template['id'],
            'orientation' => 'landscape',
            'photo_path' => $path,
        ]);
    }

    public function test_the_generated_invitation_link_returns_the_applied_design(): void
    {
        $path = 'templates/'.$this->organizer->id.'/hero.jpg';
        Storage::disk('public')->put($path, 'fake-image');

        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Beach invite',
                'event_id' => $event->id,
                'design' => $this->design($path),
            ])
            ->assertCreated();

        $guest = Guest::factory()->create(['event_id' => $event->id]);

        $this->getJson("/api/invitations/{$guest->invitation_token}")
            ->assertOk()
            ->assertJsonPath('data.event.template_id', $event->fresh()->template_id)
            ->assertJsonPath('data.template.orientation', 'landscape')
            ->assertJsonPath('data.template.design.orientation', 'landscape')
            ->assertJsonPath('data.template.design.photo.path', $path)
            ->assertJsonPath('data.template.design.photo.url', '/api/media/'.$path);
    }

    public function test_a_template_can_be_switched_to_portrait_without_a_photo(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Portrait invite',
                'design' => $this->design('', [
                    'orientation' => 'portrait',
                    'photo' => null,
                ]),
            ])
            ->assertCreated()
            ->assertJsonPath('data.orientation', 'portrait')
            ->assertJsonPath('data.design.photo', null)
            ->json('data');

        $this->assertNull($template['photo_path']);
    }

    public function test_photo_can_be_saved_as_the_full_background(): void
    {
        $path = 'templates/'.$this->organizer->id.'/background.jpg';
        Storage::disk('public')->put($path, 'fake-image');

        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Full photo background',
                'design' => $this->design($path, [
                    'photo_as_background' => true,
                    'background_removed' => true,
                ]),
            ])
            ->assertCreated()
            ->json('data');

        $this->assertTrue($template['design']['photo_as_background']);
        $this->assertTrue($template['design']['background_removed']);
    }

    public function test_photo_background_flag_is_ignored_without_a_photo(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'No background photo',
                'design' => $this->design('', [
                    'photo' => null,
                    'photo_as_background' => true,
                ]),
            ])
            ->assertCreated()
            ->json('data');

        $this->assertFalse($template['design']['photo_as_background']);
    }

    public function test_dragged_text_offsets_are_saved_with_the_design(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Moved copy',
                'design' => $this->design('', [
                    'photo' => null,
                    'text_offsets' => [
                        'headline' => ['x' => 10.5, 'y' => -12.25, 'scale_x' => 1.5, 'scale_y' => 0.8],
                        'meta' => ['x' => -4, 'y' => 6, 'scale_x' => 0.9, 'scale_y' => 1.1],
                        'message' => ['x' => 3, 'y' => 4],
                    ],
                    'photo_adjust' => ['x' => 2, 'y' => -3, 'scale_x' => 1.2, 'scale_y' => 0.9],
                ]),
            ])
            ->assertCreated()
            ->json('data');

        $this->assertEquals(10.5, $template['design']['text_offsets']['headline']['x']);
        $this->assertEquals(-12.25, $template['design']['text_offsets']['headline']['y']);
        $this->assertEquals(1.5, $template['design']['text_offsets']['headline']['scale_x']);
        $this->assertEquals(0.8, $template['design']['text_offsets']['headline']['scale_y']);
        $this->assertEquals(3, $template['design']['text_offsets']['message']['x']);
        // Missing stretch values fall back to 1, so older designs still load.
        $this->assertEquals(1, $template['design']['text_offsets']['message']['scale_x']);
        // The date/venue line is adjustable too.
        $this->assertEquals(-4, $template['design']['text_offsets']['meta']['x']);
        $this->assertEquals(0.9, $template['design']['text_offsets']['meta']['scale_x']);
        // And the main photo has its own drag/stretch.
        $this->assertEquals(2, $template['design']['photo_adjust']['x']);
        $this->assertEquals(1.2, $template['design']['photo_adjust']['scale_x']);
    }

    public function test_removed_background_and_deleted_text_are_saved_with_the_design(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Minimal copy',
                'design' => $this->design('', [
                    'photo' => null,
                    'background_removed' => true,
                    'hidden_text_fields' => ['subtitle', 'meta', 'subtitle'],
                ]),
            ])
            ->assertCreated()
            ->json('data');

        $this->assertTrue($template['design']['background_removed']);
        $this->assertSame(['subtitle', 'meta'], $template['design']['hidden_text_fields']);
    }

    public function test_saving_a_photo_that_does_not_exist_is_rejected(): void
    {
        $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Ghost photo',
                'design' => $this->design('templates/'.$this->organizer->id.'/missing.jpg'),
            ])
            ->assertStatus(422);
    }

    public function test_an_organizer_can_update_and_delete_their_own_template(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'First draft',
                'design' => $this->design('', ['photo' => null]),
            ])
            ->assertCreated()
            ->json('data');

        $this->actingAs($this->organizer)
            ->putJson("/api/organizer/templates/{$template['id']}", [
                'name' => 'Final draft',
                'design' => $this->design('', [
                    'photo' => null,
                    'orientation' => 'portrait',
                    'headline' => 'Updated headline',
                ]),
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Final draft')
            ->assertJsonPath('data.orientation', 'portrait')
            ->assertJsonPath('data.design.headline', 'Updated headline');

        // Editing keeps one row instead of filling the library with copies.
        $this->assertSame(1, Template::where('owner_id', $this->organizer->id)->count());

        $this->actingAs($this->organizer)
            ->deleteJson("/api/organizer/templates/{$template['id']}")
            ->assertOk();

        $this->assertDatabaseMissing('templates', ['id' => $template['id']]);
    }

    public function test_another_organizer_cannot_change_or_use_someone_elses_template(): void
    {
        $other = User::factory()->organizer()->create();

        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'Private design',
                'design' => $this->design('', ['photo' => null]),
            ])
            ->assertCreated()
            ->json('data');

        $otherEvent = Event::factory()->create(['organizer_id' => $other->id]);

        $this->actingAs($other)
            ->putJson("/api/organizer/templates/{$template['id']}", ['name' => 'Hijacked'])
            ->assertForbidden();

        $this->actingAs($other)
            ->deleteJson("/api/organizer/templates/{$template['id']}")
            ->assertForbidden();

        $this->actingAs($other)
            ->postJson('/api/organizer/templates', [
                'template_id' => $template['id'],
                'event_id' => $otherEvent->id,
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('templates', ['id' => $template['id'], 'name' => 'Private design']);
        $this->assertNull($otherEvent->fresh()->template_id);
    }

    public function test_a_template_cannot_be_applied_to_an_event_you_do_not_own(): void
    {
        $template = $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'name' => 'My design',
                'design' => $this->design('', ['photo' => null]),
            ])
            ->assertCreated()
            ->json('data');

        $foreignEvent = Event::factory()->create([
            'organizer_id' => User::factory()->organizer()->create()->id,
        ]);

        $this->actingAs($this->organizer)
            ->postJson('/api/organizer/templates', [
                'template_id' => $template['id'],
                'event_id' => $foreignEvent->id,
            ])
            ->assertForbidden();

        $this->assertNull($foreignEvent->fresh()->template_id);
    }
}
