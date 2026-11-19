<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'organizer_id' => $this->organizer_id,
            'category_id' => $this->category_id,
            'theme_id' => $this->theme_id,
            'template_id' => $this->template_id,
            'title' => $this->title,
            'slug' => $this->slug,
            'description' => $this->description,
            'banner_path' => $this->banner_path,
            'banner' => $this->banner ?? [],
            'banner_url' => $this->banner_path ? '/api/media/'.$this->banner_path : null,
            'plus_ones_enabled' => (bool) $this->plus_ones_enabled,
            'max_companions' => (int) ($this->max_companions ?? 0),
            'venue_name' => $this->venue_name,
            'venue_address' => $this->venue_address,
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'rsvp_deadline' => $this->rsvp_deadline?->toIso8601String(),
            'capacity' => $this->capacity,
            'visibility' => $this->visibility,
            'status' => $this->status->value ?? $this->status,
            'settings' => $this->settings ?? [],
            'rsvp_open' => $this->isRsvpOpen(),
            'is_over' => $this->isOver(),
            'organizer' => new UserResource($this->whenLoaded('organizer')),
            'category' => new EventCategoryResource($this->whenLoaded('category')),
            'theme' => new ThemeResource($this->whenLoaded('theme')),
            'template' => new TemplateResource($this->whenLoaded('template')),
            'guests_count' => $this->whenCounted('guests'),
            'rsvps_count' => $this->whenCounted('rsvps'),
            'confirmed_count' => $this->when(isset($this->confirmed_count), fn () => (int) $this->confirmed_count),
            'checked_in_count' => $this->when(isset($this->checked_in_count), fn () => (int) $this->checked_in_count),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
