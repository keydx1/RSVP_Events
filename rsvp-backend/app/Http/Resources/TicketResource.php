<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TicketResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'rsvp_id' => $this->rsvp_id,
            'ticket_code' => $this->ticket_code,
            'qr_payload' => $this->qr_payload,
            'qr_image' => $this->when(isset($this->qr_image), fn () => $this->qr_image),
            'issued_at' => $this->issued_at?->toIso8601String(),
            'checked_in_at' => $this->checked_in_at?->toIso8601String(),
            'is_checked_in' => $this->isCheckedIn(),
            'guest' => new GuestResource($this->whenLoaded('rsvp.guest')),
            'event' => new EventResource($this->whenLoaded('event')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
