<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database (§6.2 call order).
     */
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            CategorySeeder::class,
            ThemeSeeder::class,
            TemplateSeeder::class,
            SettingSeeder::class,
            DemoUsersSeeder::class,
        ]);
    }
}
