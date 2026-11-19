<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class SubmitAttendanceRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'status' => ['required', Rule::in(['attending', 'not_attending'])],
            // Optional head-count; a blank or missing answer means coming alone.
            'companion_count' => ['sometimes', 'integer', 'min:0', 'max:20'],
            // Required whenever the attendee says they cannot make it.
            'reason' => ['nullable', 'string', 'max:1000', 'required_if:status,not_attending'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Please enter your full name.',
            'name.min' => 'Please enter your full name.',
            'reason.required_if' => 'Please tell the organizer why you cannot attend.',
        ];
    }
}
