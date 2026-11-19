<?php

namespace Database\Factories;

use App\Enums\RsvpStatus;
use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Rsvp>
 */
class RsvpFactory extends Factory
{
    protected $model = Rsvp::class;

    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'guest_id' => Guest::factory(),
            'status' => RsvpStatus::CONFIRMED->value,
            'guest_count' => 1,
            'responded_at' => now(),
        ];
    }

    public function declined(): static
    {
        return $this->state(fn () => [
            'status' => RsvpStatus::DECLINED->value,
            'guest_count' => 1,
            'decline_reason' => 'Away that weekend.',
        ]);
    }

    public function seats(int $seats): static
    {
        return $this->state(fn () => ['guest_count' => $seats]);
    }
}
