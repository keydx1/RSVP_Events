<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class StoreTemplateRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:templates,slug'],
            'scope' => ['sometimes', Rule::in(['global', 'organizer'])],
            'theme_id' => ['nullable', 'exists:themes,id'],
            'blocks' => ['nullable', 'array'],
            'blocks.*.type' => ['required_with:blocks', 'string', 'max:40'],
            'blocks.*.title' => ['nullable', 'string', 'max:200'],
            'blocks.*.subtitle' => ['nullable', 'string', 'max:200'],
            'blocks.*.body' => ['nullable', 'string', 'max:5000'],
            'thumbnail_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
