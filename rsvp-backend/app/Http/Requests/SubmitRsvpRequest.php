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
            // Required whenever the guest says they cannot attend.
            'decline_reason' => ['nullable', 'string', 'max:1000', 'required_if:status,declined'],
            // Named plus-ones. The event policy sets how many are allowed; the
            // service checks that count so the message can name the limit.
            // How many companions the guest is bringing. Optional: a guest may
            // give names, a number, both, or none at all.
            'companion_count' => ['sometimes', 'integer', 'min:0', 'max:20'],
            'companions' => ['sometimes', 'array', 'max:20'],
            'companions.*.name' => ['required', 'string', 'min:2', 'max:180'],
            'companions.*.email' => ['nullable', 'email', 'max:255'],
            'companions.*.phone' => ['nullable', 'string', 'max:40'],
            'companions.*.dietary_restrictions' => ['nullable', 'string', 'max:500'],
            'message' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
