<?php

namespace Database\Seeders;

use App\Enums\TemplateScope;
use App\Models\Theme;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ThemeSeeder extends Seeder
{
    public function run(): void
    {
        $themes = [
            [
                'name' => 'Garden Green',
                'colors' => ['primary' => '#0E7B54', 'accent' => '#6FD6AE', 'bg' => '#F6F5EF', 'ink' => '#191E1A'],
            ],
            [
                'name' => 'Blush Wedding',
                'colors' => ['primary' => '#C9508A', 'accent' => '#E585B4', 'bg' => '#FCFBF7', 'ink' => '#191E1A'],
            ],
            [
                'name' => 'Midnight Corporate',
                'colors' => ['primary' => '#3B7DD8', 'accent' => '#6BA5F0', 'bg' => '#131511', 'ink' => '#E9EAE2'],
            ],
            [
                'name' => 'Golden Gala',
                'colors' => ['primary' => '#F7B500', 'accent' => '#FFE04D', 'bg' => '#F6F5EF', 'ink' => '#1E2A22'],
            ],
        ];

        foreach ($themes as $theme) {
            Theme::updateOrCreate(
                ['slug' => Str::slug($theme['name'])],
                [
                    'name' => $theme['name'],
                    'slug' => Str::slug($theme['name']),
                    'scope' => TemplateScope::GLOBAL->value,
                    'owner_id' => null,
                    'colors' => $theme['colors'],
                    'fonts' => ['display' => 'Hanken Grotesk', 'body' => 'Inter'],
                    'is_active' => true,
                ]
            );
        }
    }
}
