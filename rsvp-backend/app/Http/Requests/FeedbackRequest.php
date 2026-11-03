<?php

namespace App\Http\Requests;

class FeedbackRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:2000'],
            'would_recommend' => ['nullable', 'boolean'],
        ];
    }
}
