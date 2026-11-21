<?php

namespace App\Http\Requests;

class RejectOrganizerApplicationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ];
    }
}
