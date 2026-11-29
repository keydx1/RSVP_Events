<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

class UploadOrganizerProofRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'proof' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:5120'],
            'proof_type' => ['required', Rule::in(['gcash_receipt'])],
            'gcash_reference' => ['required', 'digits_between:13,20'],
            'gcash_sender_number' => ['required', 'regex:/^(09|\+639)\d{9}$/'],
            'declared_amount' => ['required', 'integer', 'in:20000'],
            'recipient_confirmed' => ['accepted'],
        ];
    }
}
