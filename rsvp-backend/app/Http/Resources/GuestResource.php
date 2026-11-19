<?php

namespace App\Http\Resources;

use App\Support\FrontendUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GuestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'guest_number' => $this->guest_number,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'group_name' => $this->group_name,
            'plus_ones_allowed' => $this->plus_ones_allowed,
            'invitation_token' => $this->invitation_token,
            'invitation_url' => FrontendUrl::invitation($this->invitation_token),
            'invited_at' => $this->invited_at?->toIso8601String(),
            'import_batch_id' => $this->import_batch_id,
            // The event policy needs the event; fall back to the guest's own
            // allowance when this resource is resolved without it loaded.
            'companion_limit' => $this->relationLoaded('event') && $this->event
                ? $this->event->companionLimitFor($this->resource)
                : (int) $this->plus_ones_allowed,
            'companions' => RsvpCompanionResource::collection($this->whenLoaded('companions')),
            'rsvp' => new RsvpResource($this->whenLoaded('rsvp')),
            // Present on the guest-account invitation list, where each row needs
            // its event; the organizer guest table does not load it.
            'event' => new EventResource($this->whenLoaded('event')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
