<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;
use App\Rules\StrongPassword;
use Illuminate\Validation\Rule;

class StoreUserRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email', new GmailEmail()],
            'password' => ['required', 'string', 'confirmed', new StrongPassword()],
            'role' => ['required', Rule::in(['admin', 'organizer', 'guest'])],
            'phone' => ['nullable', 'string', 'max:40'],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['email' => strtolower(trim((string) $this->input('email')))]);
    }
}
