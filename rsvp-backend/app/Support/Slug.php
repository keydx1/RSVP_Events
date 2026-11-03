<?php

namespace App\Support;

use Illuminate\Support\Str;

class Slug
{
    /**
     * Build a slug unique within $table, ignoring the row being updated.
     */
    public static function unique(string $table, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: Str::random(8);
        $slug = $base;
        $i = 2;

        while (
            \DB::table($table)
                ->where('slug', $slug)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
