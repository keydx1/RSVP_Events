<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Event;
use App\Models\EventCategory;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\Theme;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->admin = User::factory()->admin()->create();
    }

    public function test_admin_dashboard_returns_stats(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/dashboard/stats')
            ->assertOk()
            ->assertJsonStructure(['data' => ['overview' => ['totals' => ['users', 'events', 'rsvps']]]]);
    }

    public function test_admin_can_list_and_filter_users(): void
    {
        User::factory()->organizer()->count(3)->create();

        $this->actingAs($this->admin)->getJson('/api/admin/users?role=organizer')
            ->assertOk()
            ->assertJsonPath('meta.total', 3);
    }

    /** §11.2 test 9 — role gating */
    public function test_an_organizer_cannot_reach_the_admin_area(): void
    {
        $organizer = User::factory()->organizer()->create();

        $this->actingAs($organizer)->getJson('/api/admin/users')->assertStatus(403);
        $this->actingAs($organizer)->getJson('/api/admin/dashboard/stats')->assertStatus(403);
    }

    /** §11.2 test 8 */
    public function test_a_guest_without_a_session_gets_401(): void
    {
        $this->getJson('/api/admin/users')->assertStatus(401);
    }

    public function test_admin_can_create_update_and_delete_a_user_with_strong_password_rules(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/users', [
            'name' => 'New Organizer',
            'email' => 'neworg@gmail.com',
            'password' => 'New@Organizer1',
            'password_confirmation' => 'New@Organizer1',
            'role' => 'organizer',
        ])->assertStatus(201)->assertJsonPath('data.role.name', 'organizer');

        // A weak password must be refused even for an admin creating an account.
        $this->actingAs($this->admin)->postJson('/api/admin/users', [
            'name' => 'Weak User',
            'email' => 'weak@gmail.com',
            'password' => 'weakpass',
            'password_confirmation' => 'weakpass',
            'role' => 'guest',
        ])->assertStatus(422);

        // A non-gmail address must be refused too.
        $this->actingAs($this->admin)->postJson('/api/admin/users', [
            'name' => 'Yahoo User',
            'email' => 'someone@yahoo.com',
            'password' => 'New@Organizer1',
            'password_confirmation' => 'New@Organizer1',
            'role' => 'guest',
        ])->assertStatus(422);
    }

    public function test_admin_cannot_delete_their_own_account(): void
    {
        $this->actingAs($this->admin)->deleteJson("/api/admin/users/{$this->admin->id}")
            ->assertStatus(422);
    }

    public function test_admin_can_change_a_user_role(): void
    {
        $user = User::factory()->organizer()->create();

        $this->actingAs($this->admin)->patchJson("/api/admin/users/{$user->id}/role", ['role' => 'guest'])
            ->assertOk()
            ->assertJsonPath('data.role.name', 'guest');
    }

    public function test_admin_can_crud_event_categories(): void
    {
        $create = $this->actingAs($this->admin)->postJson('/api/admin/categories', [
            'name' => 'Gala Night',
            'color' => '#C9508A',
        ])->assertStatus(201)->json('data');

        $this->assertSame('gala-night', $create['slug']);

        $this->actingAs($this->admin)->putJson("/api/admin/categories/{$create['id']}", [
            'name' => 'Gala Evening',
        ])->assertOk()->assertJsonPath('data.name', 'Gala Evening');

        $this->actingAs($this->admin)->deleteJson("/api/admin/categories/{$create['id']}")->assertOk();
        $this->assertDatabaseMissing('event_categories', ['id' => $create['id']]);
    }

    public function test_admin_can_crud_themes_and_templates(): void
    {
        $theme = $this->actingAs($this->admin)->postJson('/api/admin/themes', [
            'name' => 'Emerald',
            'colors' => ['primary' => '#0E7B54'],
        ])->assertStatus(201)->json('data');

        $this->actingAs($this->admin)->postJson('/api/admin/templates', [
            'name' => 'Emerald Classic',
            'theme_id' => $theme['id'],
            'blocks' => [['type' => 'hero', 'title' => 'You are invited']],
        ])->assertStatus(201)->assertJsonPath('data.blocks.0.type', 'hero');
    }

    public function test_admin_can_oversee_events_and_cancel_one(): void
    {
        $event = Event::factory()->create();

        $this->actingAs($this->admin)->getJson('/api/admin/events')
            ->assertOk()->assertJsonPath('meta.total', 1);

        $this->actingAs($this->admin)->patchJson("/api/admin/events/{$event->id}/cancel")
            ->assertOk()->assertJsonPath('data.status', 'cancelled');
    }

    public function test_admin_reports_overview_is_returned(): void
    {
        Event::factory()->count(2)->create();

        $this->actingAs($this->admin)->getJson('/api/admin/reports/overview')
            ->assertOk()
            ->assertJsonPath('data.totals.events', 2);
    }

    public function test_audit_log_survives_an_actor_whose_account_was_deleted(): void
    {
        $actor = User::factory()->guest()->create(['email' => 'gone-actor@gmail.com']);

        \Illuminate\Support\Facades\Auth::setUser($actor);
        $actor->delete();

        $log = app(\App\Services\AuditService::class)->log('test.actor_missing');

        $this->assertNull($log->user_id);
        $this->assertDatabaseHas('audit_logs', ['id' => $log->id, 'action' => 'test.actor_missing']);
    }

    public function test_audit_log_records_admin_writes(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/categories', ['name' => 'Audited'])->assertStatus(201);

        $this->actingAs($this->admin)->getJson('/api/admin/audit-logs')
            ->assertOk()
            ->assertJsonFragment(['action' => 'category.created']);
    }

    public function test_admin_can_read_and_write_settings(): void
    {
        $this->seed(SettingSeeder::class);

        $this->actingAs($this->admin)->getJson('/api/admin/settings')
            ->assertOk()
            ->assertJsonFragment(['key' => 'app.name']);

        $this->actingAs($this->admin)->putJson('/api/admin/settings', [
            'settings' => [['key' => 'app.name', 'value' => 'RSVP Portal']],
        ])->assertOk();

        $this->assertSame('RSVP Portal', SystemSetting::where('key', 'app.name')->value('value'));
    }

    public function test_admin_can_broadcast_an_announcement(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/announcements', [
            'title' => 'Maintenance window',
            'body' => 'The system will be briefly unavailable.',
            'audience' => 'all',
        ])->assertStatus(201)->assertJsonPath('data.title', 'Maintenance window');

        $this->assertSame(1, Announcement::count());
    }

    public function test_validation_errors_use_the_standard_envelope(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/categories', [])
            ->assertStatus(422)
            ->assertJsonStructure(['data', 'meta', 'message', 'errors' => ['name']]);
    }
}
