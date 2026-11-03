<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\Rsvp;
use App\Models\Ticket;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Ticket>
 */
class TicketFactory extends Factory
{
    protected $model = Ticket::class;

    public function definition(): array
    {
        $code = strtoupper(Str::random(4)).'-'.strtoupper(Str::random(8));

        return [
            'rsvp_id' => Rsvp::factory(),
            'event_id' => Event::factory(),
            'ticket_code' => $code,
            'qr_payload' => $code,
            'issued_at' => now(),
            'checked_in_at' => null,
        ];
    }
}
