<?php

namespace App\Models;

use App\Enums\PermissionName;
use App\Enums\RoleName;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role_id',
        'phone',
        'avatar_path',
        'status',
        'organizer_until',
        'last_login_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'organizer_until' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function organizedEvents(): HasMany
    {
        return $this->hasMany(Event::class, 'organizer_id');
    }

    public function themes(): HasMany
    {
        return $this->hasMany(Theme::class, 'owner_id');
    }

    public function templates(): HasMany
    {
        return $this->hasMany(Template::class, 'owner_id');
    }

    public function guestRecords(): HasMany
    {
        return $this->hasMany(Guest::class);
    }

    public function organizerApplications(): HasMany
    {
        return $this->hasMany(OrganizerApplication::class);
    }

    public function organizerSubscriptions(): HasMany
    {
        return $this->hasMany(OrganizerSubscription::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }


    public function roleName(): ?string
    {
        return $this->role?->name ?? $this->role()->value('name');
    }

    public function hasRole(RoleName|string ...$roles): bool
    {
        $names = array_map(
            fn ($r) => $r instanceof RoleName ? $r->value : $r,
            $roles
        );

        return in_array($this->roleName(), $names, true);
    }

    public function isAdmin(): bool
    {
        return $this->hasRole(RoleName::ADMIN);
    }

    public function isOrganizer(): bool
    {
        return $this->hasRole(RoleName::ORGANIZER);
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    /** Permissions are inherited from the assigned role — never stored per user. */
    public function permissionNames(): array
    {
        if (! $this->relationLoaded('role')) {
            $this->load('role.permissions');
        } elseif ($this->role && ! $this->role->relationLoaded('permissions')) {
            $this->role->load('permissions');
        }

        return $this->role?->permissionNames() ?? [];
    }

    public function hasPermission(PermissionName|string ...$permissions): bool
    {
        $names = array_map(
            fn ($p) => $p instanceof PermissionName ? $p->value : $p,
            $permissions
        );

        return array_intersect($names, $this->permissionNames()) !== [];
    }
}
