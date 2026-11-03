<?php

namespace App\Enums;

enum RsvpStatus: string
{
    case PENDING = 'pending';
    case CONFIRMED = 'confirmed';
    case DECLINED = 'declined';
    case MAYBE = 'maybe';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }

    /** Statuses that consume capacity. */
    public function consumesCapacity(): bool
    {
        return $this === self::CONFIRMED;
    }

    /** A response that entitles the guest to a ticket. */
    public function entitlesTicket(): bool
    {
        return $this === self::CONFIRMED;
    }
}
