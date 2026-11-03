<?php

namespace Database\Seeders;

use App\Enums\RoleName;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        foreach (RoleName::cases() as $role) {
            Role::updateOrCreate(
                ['name' => $role->value],
                ['description' => $role->label()]
            );
        }

        // Roles without a permission matrix would be locked out by the
        // `permission` middleware, so seeding roles always seeds permissions.
        $this->call(PermissionSeeder::class);
    }
}
