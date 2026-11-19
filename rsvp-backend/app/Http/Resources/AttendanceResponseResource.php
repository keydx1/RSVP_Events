<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AttendanceResponseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'guest_id' => $this->guest_id,
            'template_id' => $this->template_id,
            'attendee_name' => $this->attendee_name,
            'status' => $this->status,
            'companion_count' => (int) $this->companion_count,
            'reason' => $this->reason,
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'guest' => $this->whenLoaded('guest', fn () => $this->guest ? [
                'id' => $this->guest->id,
                'name' => $this->guest->name,
                'guest_number' => $this->guest->guest_number,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
