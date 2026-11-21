<?php

namespace App\Http\Requests;

use App\Rules\GmailEmail;
use App\Rules\MatchesFullName;
use App\Rules\StrongPassword;
use Illuminate\Validation\Rule;

class StoreOrganizerApplicationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'valid_id_name' => ['required', 'string', 'min:2', 'max:160', new MatchesFullName((string) $this->input('name'))],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email', new GmailEmail()],
            'password' => ['required', 'string', 'confirmed', new StrongPassword()],
            'phone' => ['required', 'string', 'regex:/^(09|\+639)\d{9}$/'],
            'organization_name' => ['required', 'string', 'min:2', 'max:120'],
            'event_types' => ['required', 'array', 'min:1', 'max:10'],
            'event_types.*' => ['string', Rule::in(['wedding', 'birthday', 'corporate', 'debut', 'reunion', 'other'])],
            'valid_id' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:5120'],
            'terms' => ['accepted'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(trim((string) $this->input('email'))),
            'name' => trim((string) $this->input('name')),
            'phone' => trim((string) $this->input('phone')),
        ]);
    }
}
