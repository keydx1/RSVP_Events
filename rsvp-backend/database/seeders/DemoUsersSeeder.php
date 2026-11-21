<?php

namespace Database\Seeders;

use App\Enums\RoleName;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Requirements #13 and #14 — the exact seeded credentials (§6.2).
 */
class DemoUsersSeeder extends Seeder
{
    public function run(): void
    {
        $adminRole = Role::where('name', RoleName::ADMIN->value)->firstOrFail();
        $organizerRole = Role::where('name', RoleName::ORGANIZER->value)->firstOrFail();

        User::updateOrCreate(
            ['email' => 'carlalcantara22sh@gmail.com'],
            [
                'name' => 'Carl Alcantara',
                'password' => Hash::make('Carl@12345'),   // passes §8.3
                'role_id' => $adminRole->id,
                'status' => 'active',
                'email_verified_at' => now(),
            ]
        );

        User::updateOrCreate(
            ['email' => 'banthings2@gmail.com'],
            [
                'name' => 'Ayban Organizer',
                'password' => Hash::make('Ayban@12345'),  // passes §8.3
                'role_id' => $organizerRole->id,
                'status' => 'active',
                'email_verified_at' => now(),
            ]
        );

    }
}
