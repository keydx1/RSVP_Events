<?php

namespace Database\Factories;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    protected $model = Event::class;

    public function definition(): array
    {
        $title = fake()->unique()->catchPhrase();

        return [
            'organizer_id' => User::factory(),
            'category_id' => null,
            'theme_id' => null,
            'template_id' => null,
            'title' => $title,
            'slug' => Str::slug($title).'-'.Str::random(4),
            'description' => fake()->paragraph(),
            'venue_name' => fake()->company(),
            'venue_address' => fake()->address(),
            'starts_at' => now()->addDays(10),
            'ends_at' => now()->addDays(10)->addHours(4),
            'rsvp_deadline' => now()->addDays(7),
            'capacity' => null,
            'visibility' => 'private',
            'status' => EventStatus::PUBLISHED->value,
            'settings' => [],
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => EventStatus::DRAFT->value]);
    }

    public function past(): static
    {
        return $this->state(fn () => [
            'starts_at' => now()->subDays(3),
            'ends_at' => now()->subDays(3)->addHours(4),
            'rsvp_deadline' => now()->subDays(5),
        ]);
    }

    public function capacity(int $capacity): static
    {
        return $this->state(fn () => ['capacity' => $capacity]);
    }
}
