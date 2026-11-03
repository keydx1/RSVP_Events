<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;

class ForgotPasswordRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:255', new GmailEmail()],
        ];
    }
}
