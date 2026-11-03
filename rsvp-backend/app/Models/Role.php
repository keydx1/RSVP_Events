<?php

namespace App\Models;

use App\Enums\PermissionName;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class Role extends Model
{
    use HasFactory;

    /** Seeded roles are protected from permission edits so nobody can lock the platform out. */
    public const PROTECTED_ROLE = 'admin';

    protected $fillable = ['name', 'description'];

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class);
    }

    /** @return Collection<int, Permission> */
    public function permissionModels(): Collection
    {
        if (! $this->relationLoaded('permissions')) {
            $this->load('permissions');
        }

        return $this->permissions;
    }

    /** @return list<string> */
    public function permissionNames(): array
    {
        return $this->permissionModels()->pluck('name')->all();
    }

    public function hasPermission(PermissionName|string ...$permissions): bool
    {
        $names = array_map(
            fn ($p) => $p instanceof PermissionName ? $p->value : $p,
            $permissions
        );

        return array_intersect($names, $this->permissionNames()) !== [];
    }

    public function isProtected(): bool
    {
        return $this->name === self::PROTECTED_ROLE;
    }

    /**
     * Attach exactly these permissions, keeping only names from the catalog.
     *
     * @param  list<string>  $names
     */
    public function syncPermissions(array $names): void
    {
        $ids = Permission::whereIn('name', $names)->pluck('id');
        $this->permissions()->sync($ids);
        $this->unsetRelation('permissions');
    }
}
