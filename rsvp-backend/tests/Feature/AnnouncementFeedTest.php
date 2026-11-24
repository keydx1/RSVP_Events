<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AnnouncementFeedTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function announce(string $title, string $audience, array $attributes = []): Announcement
    {
        return Announcement::create([
            'title' => $title,
            'body' => "{$title} body",
            'audience' => $audience,
            'published_at' => now()->subHour(),
            ...$attributes,
        ]);
    }

    public function test_the_feed_returns_only_active_broadcasts_meant_for_organizers(): void
    {
        $this->announce('Everyone', 'all');
        $this->announce('Organizers only', 'organizer');
        $this->announce('Admins only', 'admin');
        $this->announce('Guests only', 'guest');
        $this->announce('Already expired', 'all', ['expires_at' => now()->subMinute()]);
        $this->announce('Not published yet', 'all', ['published_at' => now()->addDay()]);

        $items = $this->actingAs(User::factory()->organizer()->create())
            ->getJson('/api/organizer/announcements')
            ->assertOk()
            ->json('data');

        $this->assertCount(2, $items);
        $this->assertEqualsCanonicalizing(
            ['Everyone', 'Organizers only'],
            array_column($items, 'title'),
        );
    }

    public function test_the_feed_is_newest_first(): void
    {
        $this->announce('Older', 'all', ['published_at' => now()->subDays(2)]);
        $this->announce('Newer', 'organizer', ['published_at' => now()->subMinutes(5)]);

        $items = $this->actingAs(User::factory()->organizer()->create())
            ->getJson('/api/organizer/announcements')
            ->assertOk()
            ->json('data');

        $this->assertSame(['Newer', 'Older'], array_column($items, 'title'));
    }

    public function test_the_feed_is_empty_when_nothing_has_been_published(): void
    {
        $this->actingAs(User::factory()->organizer()->create())
            ->getJson('/api/organizer/announcements')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_a_guest_account_cannot_read_the_organizer_feed(): void
    {
        $this->announce('Everyone', 'all');

        $this->actingAs(User::factory()->guest()->create())
            ->getJson('/api/organizer/announcements')
            ->assertStatus(403);
    }
}
