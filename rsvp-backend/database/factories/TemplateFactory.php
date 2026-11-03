<?php

namespace Database\Factories;

use App\Enums\TemplateScope;
use App\Models\Template;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Template>
 */
class TemplateFactory extends Factory
{
    protected $model = Template::class;

    public function definition(): array
    {
        $name = fake()->unique()->words(2, true);

        return [
            'name' => Str::title($name),
            'slug' => Str::slug($name),
            'scope' => TemplateScope::GLOBAL->value,
            'owner_id' => null,
            'theme_id' => null,
            'blocks' => [['type' => 'hero', 'title' => 'You are invited']],
            'is_active' => true,
        ];
    }
}
