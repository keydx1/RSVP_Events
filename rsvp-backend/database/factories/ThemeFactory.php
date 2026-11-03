<?php

namespace Database\Factories;

use App\Enums\TemplateScope;
use App\Models\Theme;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Theme>
 */
class ThemeFactory extends Factory
{
    protected $model = Theme::class;

    public function definition(): array
    {
        $name = fake()->unique()->words(2, true);

        return [
            'name' => Str::title($name),
            'slug' => Str::slug($name),
            'scope' => TemplateScope::GLOBAL->value,
            'owner_id' => null,
            'colors' => ['primary' => '#0E7B54', 'accent' => '#6FD6AE'],
            'fonts' => ['display' => 'Hanken Grotesk', 'body' => 'Inter'],
            'is_active' => true,
        ];
    }
}
