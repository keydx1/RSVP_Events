<?php

namespace Database\Seeders;

use App\Enums\PermissionName;
use App\Enums\RoleName;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    /**
     * Creates the catalog rows and gives every role its starting matrix.
     * Only roles without any permissions are filled, so an admin's later
     * revocations survive a re-seed. The admin role is always kept complete.
     */
    public function run(): void
    {
        foreach (PermissionName::cases() as $permission) {
            Permission::updateOrCreate(['name' => $permission->value]);
        }

        foreach (RoleName::cases() as $roleName) {
            $role = Role::where('name', $roleName->value)->first();
            if (! $role) {
                continue;
            }

            $ids = Permission::whereIn('name', PermissionName::defaultsFor($roleName))->pluck('id');

            if ($roleName === RoleName::ADMIN) {
                $role->permissions()->sync($ids);
                continue;
            }

            if ($role->permissions()->count() === 0) {
                $role->permissions()->sync($ids);
            }
        }
    }
}
