<?php

namespace App\Http\Requests;

use App\Support\ApiResponse;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;

/**
 * Every write goes through a Form Request (§12 Input). On failure the response
 * uses the same envelope shape react-hook-form consumes via setError (§5.4).
 */
abstract class ApiFormRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new ValidationException(
            $validator,
            ApiResponse::error('The given data was invalid.', 422, $validator->errors()->toArray())
        );
    }
}
