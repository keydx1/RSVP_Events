<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class StoreThemeRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:themes,slug'],
            'scope' => ['sometimes', Rule::in(['global', 'organizer'])],
            'colors' => ['nullable', 'array'],
            'fonts' => ['nullable', 'array'],
            'preview_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
