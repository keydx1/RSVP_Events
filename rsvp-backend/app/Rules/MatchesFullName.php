<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Str;

/**
 * The applicant types the full name printed on their government ID. The server
 * cannot read the image, so it enforces that the two entered names are the
 * same words — ignoring letter case, word order, punctuation and accents.
 * Admin review still compares those words with the actual ID image.
 */
class MatchesFullName implements ValidationRule
{
    public function __construct(private string $fullName) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $entered = is_string($value) ? self::tokens($value) : [];

        if ($entered === [] || $entered !== self::tokens($this->fullName)) {
            $fail('The name on your valid ID must match the full name you entered.');
        }
    }

    /** @return list<string> */
    public static function tokens(string $value): array
    {
        $value = Str::lower(Str::ascii($value));
        $value = (string) preg_replace('/[^a-z0-9\s]+/', ' ', $value);
        $tokens = preg_split('/\s+/', trim($value), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        sort($tokens);

        return $tokens;
    }
}
