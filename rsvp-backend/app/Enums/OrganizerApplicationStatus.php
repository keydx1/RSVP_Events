<?php
// This enum represents the different statuses of an organizer application.
namespace App\Enums;

enum OrganizerApplicationStatus: string
{
    case PAYMENT_PENDING = 'payment_pending';
    case PENDING_REVIEW = 'pending_review';
    case PAID = 'paid';
    case REJECTED = 'rejected';
    case EXPIRED = 'expired';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }

    /** Statuses that block a second application from the same account. */
    public static function openValues(): array
    {
        return [self::PAYMENT_PENDING->value, self::PENDING_REVIEW->value];
    }

    public function label(): string
    {
        return match ($this) {
            self::PAYMENT_PENDING => 'Waiting for GCash payment',
            self::PENDING_REVIEW => 'Payment received',
            self::PAID => 'Paid',
            self::REJECTED => 'Rejected',
            self::EXPIRED => 'Expired',
        };
    }
}
