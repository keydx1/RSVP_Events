<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;
use App\Rules\StrongPassword;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends ApiFormRequest
{
    public function rules(): array
    {
        $userId = $this->route('user')?->id;

        return [
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'email' => ['sometimes', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId), new GmailEmail()],
            'password' => ['sometimes', 'string', 'confirmed', new StrongPassword()],
            'role' => ['sometimes', Rule::in(['admin', 'organizer', 'guest'])],
            'phone' => ['nullable', 'string', 'max:40'],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
        ];
    }
}
