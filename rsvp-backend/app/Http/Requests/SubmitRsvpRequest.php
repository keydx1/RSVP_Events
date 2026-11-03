<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class SubmitRsvpRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::in(['confirmed', 'declined', 'maybe'])],
            'guest_count' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'dietary_restrictions' => ['nullable', 'string', 'max:500'],
            'message' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
