<?php

namespace Database\Seeders;

use App\Models\EventCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Wedding', 'color' => '#C9508A', 'icon' => 'heart'],
            ['name' => 'Birthday', 'color' => '#F7B500', 'icon' => 'cake'],
            ['name' => 'Corporate', 'color' => '#3B7DD8', 'icon' => 'briefcase'],
            ['name' => 'Seminar', 'color' => '#0E7B54', 'icon' => 'presentation'],
            ['name' => 'Concert', 'color' => '#C0453F', 'icon' => 'music'],
            ['name' => 'Reunion', 'color' => '#6FD6AE', 'icon' => 'users'],
        ];

        foreach ($categories as $i => $category) {
            EventCategory::updateOrCreate(
                ['slug' => Str::slug($category['name'])],
                $category + ['slug' => Str::slug($category['name']), 'sort_order' => $i, 'is_active' => true]
            );
        }
    }
}
