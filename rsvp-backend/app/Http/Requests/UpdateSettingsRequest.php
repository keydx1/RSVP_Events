<?php

namespace App\Http\Requests;

class UpdateSettingsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.key' => ['required', 'string', 'max:120'],
            'settings.*.value' => ['nullable'],
        ];
    }
}
