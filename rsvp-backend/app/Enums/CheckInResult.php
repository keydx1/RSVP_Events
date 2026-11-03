<?php

namespace App\Enums;

enum CheckInResult: string
{
    case SUCCESS = 'success';
    case DUPLICATE = 'duplicate';
    case INVALID = 'invalid';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }
}
