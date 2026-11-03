<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Requirement #11 — only @gmail.com addresses may log in or sign up (§8.2).
 */
class GmailEmail implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! preg_match('/@gmail\.com$/i', trim($value))) {
            $fail('The :attribute must end with @gmail.com.');
        }
    }
}
