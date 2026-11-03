<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'is_protected' => $this->name === \App\Models\Role::PROTECTED_ROLE,
            'permissions' => $this->whenLoaded(
                'permissions',
                fn () => $this->permissions->pluck('name')->values()->all(),
                []
            ),
            'users_count' => $this->whenCounted('users', fn () => (int) $this->users_count, 0),
        ];
    }
}
