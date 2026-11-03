<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Requirement #12 — strong password policy (§8.3).
 *
 * The regex is byte-identical to the frontend's STRONG_PASSWORD_RE so the two
 * sides can never disagree.
 */
class StrongPassword implements ValidationRule
{
    public const RE = '/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{10,}$/';

    public const BLOCKLIST = [
        'password', 'password1', 'qwerty123', '123456789', '1234567890',
        'iloveyou', 'admin12345', 'welcome123', 'letmein123',
    ];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! preg_match(self::RE, $value)) {
            $fail('The :attribute must be at least 10 characters and include an uppercase letter, a lowercase letter, a number and a symbol.');

            return;
        }

        if (in_array(strtolower($value), self::BLOCKLIST, true)) {
            $fail('The :attribute is too common. Choose a stronger password.');
        }
    }

    /** Convenience helper used by tests and the password-policy test. */
    public static function passes(string $value): bool
    {
        return (bool) preg_match(self::RE, $value)
            && ! in_array(strtolower($value), self::BLOCKLIST, true);
    }
}
