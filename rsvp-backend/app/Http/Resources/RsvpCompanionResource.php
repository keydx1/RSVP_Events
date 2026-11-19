<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RsvpCompanionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'guest_id' => $this->guest_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'dietary_restrictions' => $this->dietary_restrictions,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
