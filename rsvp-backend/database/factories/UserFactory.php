<?php

namespace Database\Factories;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role_id' => null,
            'status' => 'active',
            'remember_token' => Str::random(10),
        ];
    }

    /** Attach the named role, creating it when the test suite has no seeded roles. */
    public function role(string $name = 'organizer'): static
    {
        return $this->state(function () use ($name) {
            return ['role_id' => Role::firstOrCreate(['name' => $name])->id];
        });
    }

    public function admin(): static
    {
        return $this->role('admin');
    }

    public function organizer(): static
    {
        return $this->role('organizer');
    }

    public function guest(): static
    {
        return $this->role('guest');
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
