<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UpdateEventRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'string', 'min:3', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category_id' => ['nullable', 'exists:event_categories,id'],
            'theme_id' => ['nullable', 'exists:themes,id'],
            'template_id' => ['nullable', 'exists:templates,id'],
            'venue_name' => ['nullable', 'string', 'max:180'],
            'venue_address' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['sometimes', 'date'],
            'ends_at' => ['nullable', 'date'],
            'rsvp_deadline' => ['nullable', 'date'],
            'capacity' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'plus_ones_enabled' => ['sometimes', 'boolean'],
            'max_companions' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'visibility' => ['sometimes', Rule::in(['public', 'private'])],
            'status' => ['sometimes', Rule::in(['draft', 'published', 'cancelled', 'completed'])],
            'settings' => ['nullable', 'array'],
        ];
    }
}
