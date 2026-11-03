<?php

namespace App\Enums;

enum TemplateScope: string
{
    case GLOBAL = 'global';
    case ORGANIZER = 'organizer';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }
}
