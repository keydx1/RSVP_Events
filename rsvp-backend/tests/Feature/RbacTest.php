<?php

namespace Tests\Feature;

use App\Enums\PermissionName;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RbacTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $organizer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->organizer = User::factory()->organizer()->create();
    }

    public function test_seeded_roles_get_their_default_permission_matrix(): void
    {
        $admin = Role::where('name', 'admin')->firstOrFail();
        $organizer = Role::where('name', 'organizer')->firstOrFail();

        $this->assertCount(count(PermissionName::cases()), $admin->permissionNames());
        $this->assertTrue($organizer->hasPermission(PermissionName::ORGANIZER_CHECKIN_MANAGE));
        $this->assertFalse($organizer->hasPermission(PermissionName::USERS_MANAGE));
    }

    public function test_session_payload_exposes_the_permissions_of_the_role(): void
    {
        $this->actingAs($this->organizer)->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.role.name', 'organizer')
            ->assertJsonFragment(['organizer.checkin.manage']);

        $this->actingAs($this->admin)->getJson('/api/user')
            ->assertOk()
            ->assertJsonFragment(['users.manage']);
    }

    public function test_admin_can_list_roles_with_the_permission_catalog(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/roles')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure([
                'data' => [['id', 'name', 'permissions', 'users_count', 'is_protected']],
                'meta' => ['catalog' => [['name', 'label', 'group']]],
            ]);
    }

    public function test_revoking_a_permission_blocks_the_matching_route_for_that_role(): void
    {
        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$event->id}/check-in")
            ->assertOk();

        $role = Role::where('name', 'organizer')->firstOrFail();
        $remaining = array_values(array_diff(
            $role->permissionNames(),
            [PermissionName::ORGANIZER_CHECKIN_MANAGE->value]
        ));

        $this->actingAs($this->admin)
            ->putJson("/api/admin/roles/{$role->id}/permissions", ['permissions' => $remaining])
            ->assertOk()
            ->assertJsonMissing(['organizer.checkin.manage']);

        // In production every request reloads the user; drop the cached role
        // relation this test process still holds.
        $this->organizer->unsetRelation('role');

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$event->id}/check-in")
            ->assertStatus(403);

        // The rest of the organizer workspace is untouched.
        $this->actingAs($this->organizer)->getJson('/api/organizer/dashboard')->assertOk();
    }

    public function test_a_permission_can_be_granted_back_to_a_role(): void
    {
        $role = Role::where('name', 'organizer')->firstOrFail();
        $role->syncPermissions([
            PermissionName::ORGANIZER_DASHBOARD_VIEW->value,
            PermissionName::ORGANIZER_EVENTS_VIEW->value,
        ]);

        $event = Event::factory()->create(['organizer_id' => $this->organizer->id]);

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$event->id}/guests")
            ->assertStatus(403);

        $this->actingAs($this->admin)->putJson("/api/admin/roles/{$role->id}/permissions", [
            'permissions' => [
                PermissionName::ORGANIZER_DASHBOARD_VIEW->value,
                PermissionName::ORGANIZER_EVENTS_VIEW->value,
                PermissionName::ORGANIZER_GUESTS_MANAGE->value,
            ],
        ])->assertOk();

        $this->organizer->unsetRelation('role');

        $this->actingAs($this->organizer)
            ->getJson("/api/organizer/events/{$event->id}/guests")
            ->assertOk();
    }

    public function test_the_administrator_role_cannot_be_stripped_of_its_permissions(): void
    {
        $adminRole = Role::where('name', 'admin')->firstOrFail();

        $this->actingAs($this->admin)
            ->putJson("/api/admin/roles/{$adminRole->id}/permissions", ['permissions' => []])
            ->assertStatus(422);

        $this->assertCount(count(PermissionName::cases()), $adminRole->fresh()->permissionNames());
    }

    public function test_unknown_permissions_are_rejected(): void
    {
        $role = Role::where('name', 'organizer')->firstOrFail();

        $this->actingAs($this->admin)
            ->putJson("/api/admin/roles/{$role->id}/permissions", ['permissions' => ['events.destroy_everything']])
            ->assertStatus(422);
    }

    public function test_an_organizer_cannot_edit_role_permissions(): void
    {
        $role = Role::where('name', 'organizer')->firstOrFail();

        $this->actingAs($this->organizer)
            ->putJson("/api/admin/roles/{$role->id}/permissions", ['permissions' => []])
            ->assertStatus(403);
    }
}
