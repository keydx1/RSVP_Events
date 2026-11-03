<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SystemSettingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'key' => $this->key,
            'value' => $this->value,
            'typed_value' => $this->typedValue(),
            'group' => $this->group,
            'type' => $this->type,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
