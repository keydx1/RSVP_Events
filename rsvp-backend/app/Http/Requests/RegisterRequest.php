<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;
use App\Rules\StrongPassword;

class RegisterRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email', new GmailEmail()],
            'password' => ['required', 'string', 'confirmed', new StrongPassword()],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(trim((string) $this->input('email'))),
            'name' => trim((string) $this->input('name')),
        ]);
    }
}
