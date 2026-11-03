<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CheckInResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'ticket_id' => $this->ticket_id,
            'guest_id' => $this->guest_id,
            'guest_name' => $this->whenLoaded('guest', fn () => $this->guest->name),
            'result' => $this->result->value ?? $this->result,
            'device_info' => $this->device_info,
            'scanned_at' => $this->scanned_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
