<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;
use App\Rules\StrongPassword;

class ResetPasswordRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'digits:6'],
            'email' => ['required', 'string', 'email', new GmailEmail()],
            'password' => ['required', 'string', 'confirmed', new StrongPassword()],
        ];
    }
}
