<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RsvpResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'guest_id' => $this->guest_id,
            'status' => $this->status->value ?? $this->status,
            'guest_count' => $this->guest_count,
            'dietary_restrictions' => $this->dietary_restrictions,
            'message' => $this->message,
            'decline_reason' => $this->decline_reason,
            'responded_at' => $this->responded_at?->toIso8601String(),
            'guest' => new GuestResource($this->whenLoaded('guest')),
            'companions' => RsvpCompanionResource::collection($this->whenLoaded('companions')),
            'ticket' => new TicketResource($this->whenLoaded('ticket')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
