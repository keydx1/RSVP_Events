<?php

namespace App\Http\Requests;

use App\Rules\MatchesFullName;
use Illuminate\Validation\Rule;

/**
 * A signed-in guest registering as an organizer reuses the account they
 * already have: only the organizer details and GCash mobile number are asked
 * again, never the email or password.
 */
class StoreMyOrganizerApplicationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        $user = $this->user('sanctum');

        return [
            'phone' => ['required', 'string', 'regex:/^(09|\+639)\d{9}$/'],
            'organization_name' => ['required', 'string', 'min:2', 'max:120'],
            'event_types' => ['required', 'array', 'min:1', 'max:10'],
            'event_types.*' => ['string', Rule::in(['wedding', 'birthday', 'corporate', 'debut', 'reunion', 'other'])],
            'valid_id_name' => ['required', 'string', 'min:2', 'max:160', new MatchesFullName((string) $user?->name)],
            'valid_id' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:5120'],
            'terms' => ['accepted'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'phone' => trim((string) $this->input('phone')),
            'organization_name' => trim((string) $this->input('organization_name')),
            'valid_id_name' => trim((string) $this->input('valid_id_name')),
        ]);
    }
}
