<?php

namespace App\Http\Requests;

class UpdateGuestRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'min:2', 'max:180'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'group_name' => ['nullable', 'string', 'max:120'],
            'plus_ones_allowed' => ['nullable', 'integer', 'min:0', 'max:20'],
        ];
    }
}
