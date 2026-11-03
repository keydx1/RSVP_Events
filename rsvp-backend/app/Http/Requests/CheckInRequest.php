<?php

namespace App\Http\Requests;

class CheckInRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'ticket_code' => ['required', 'string', 'max:64'],
            'device_info' => ['nullable', 'string', 'max:180'],
        ];
    }
}
