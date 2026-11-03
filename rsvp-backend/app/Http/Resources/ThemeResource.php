<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ThemeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'scope' => $this->scope->value ?? $this->scope,
            'owner_id' => $this->owner_id,
            'colors' => $this->colors,
            'fonts' => $this->fonts,
            'preview_path' => $this->preview_path,
            'is_active' => $this->is_active,
            'templates_count' => $this->whenCounted('templates'),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
