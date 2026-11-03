<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class StoreAnnouncementRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'min:2', 'max:180'],
            'body' => ['required', 'string', 'min:2', 'max:5000'],
            'audience' => ['sometimes', Rule::in(['all', 'admin', 'organizer', 'guest'])],
            'channels' => ['nullable', 'array'],
            'published_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after:published_at'],
        ];
    }
}
