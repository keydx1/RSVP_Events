<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TemplateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'scope' => $this->scope->value ?? $this->scope,
            'owner_id' => $this->owner_id,
            'theme_id' => $this->theme_id,
            'theme' => new ThemeResource($this->whenLoaded('theme')),
            'blocks' => $this->blocks ?? [],
            'design' => $this->design,
            'orientation' => $this->orientation ?? 'portrait',
            'photo_path' => $this->photo_path,
            'thumbnail_path' => $this->thumbnail_path,
            'is_active' => $this->is_active,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
