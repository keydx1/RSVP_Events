<?php

namespace Tests\Unit;

use App\Models\Event;
use App\Models\Guest;
use App\Models\Rsvp;
use App\Services\CapacityService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class CapacityServiceTest extends TestCase
{
    use RefreshDatabase;

    private CapacityService $capacity;

    protected function setUp(): void
    {
        parent::setUp();
        $this->capacity = new CapacityService;
    }

    public function test_unlimited_event_always_has_room(): void
    {
        $event = Event::factory()->create(['capacity' => null]);

        $this->assertNull($this->capacity->remaining($event));
        $this->assertTrue($this->capacity->hasRoom($event, 999));
    }

    public function test_seats_are_summed_from_confirmed_rsvps_only(): void
    {
        $event = Event::factory()->capacity(10)->create();
        $guestA = Guest::factory()->create(['event_id' => $event->id]);
        $guestB = Guest::factory()->create(['event_id' => $event->id]);
        $guestC = Guest::factory()->create(['event_id' => $event->id]);

        Rsvp::factory()->seats(3)->create(['event_id' => $event->id, 'guest_id' => $guestA->id]);
        Rsvp::factory()->seats(2)->create(['event_id' => $event->id, 'guest_id' => $guestB->id]);
        Rsvp::factory()->declined()->create(['event_id' => $event->id, 'guest_id' => $guestC->id]);

        $this->assertSame(5, $this->capacity->confirmedSeats($event));
        $this->assertSame(5, $this->capacity->remaining($event));
    }

    public function test_confirming_beyond_capacity_raises_a_validation_error(): void
    {
        $event = Event::factory()->capacity(2)->create();
        $guestA = Guest::factory()->create(['event_id' => $event->id]);
        Rsvp::factory()->seats(2)->create(['event_id' => $event->id, 'guest_id' => $guestA->id]);

        $this->expectException(ValidationException::class);
        $this->capacity->assertCanConfirm($event, 1);
    }

    public function test_the_current_rsvp_is_excluded_when_re_confirming(): void
    {
        $event = Event::factory()->capacity(2)->create();
        $guest = Guest::factory()->create(['event_id' => $event->id]);
        $rsvp = Rsvp::factory()->seats(2)->create(['event_id' => $event->id, 'guest_id' => $guest->id]);

        // The guest already holds all 2 seats; updating their own row must still fit.
        $this->capacity->assertCanConfirm($event, 2, $rsvp->id);
        $this->assertTrue($this->capacity->hasRoom($event, 2, $rsvp->id));
    }
}
