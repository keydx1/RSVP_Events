<?php

namespace App\Enums;

enum RoleName: string
{
    case ADMIN = 'admin';
    case ORGANIZER = 'organizer';
    case GUEST = 'guest';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::ADMIN => 'Administrator',
            self::ORGANIZER => 'Organizer',
            self::GUEST => 'Guest',
        };
    }
}
