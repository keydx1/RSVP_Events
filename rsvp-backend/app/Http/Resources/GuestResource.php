<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GuestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'group_name' => $this->group_name,
            'plus_ones_allowed' => $this->plus_ones_allowed,
            'invitation_token' => $this->invitation_token,
            'invitation_url' => url("/guest/{$this->invitation_token}/invitation"),
            'invited_at' => $this->invited_at?->toIso8601String(),
            'import_batch_id' => $this->import_batch_id,
            'rsvp' => new RsvpResource($this->whenLoaded('rsvp')),
            // Present on the guest-account invitation list, where each row needs
            // its event; the organizer guest table does not load it.
            'event' => new EventResource($this->whenLoaded('event')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
