<?php

namespace App\Models;

use App\Enums\EventStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Event extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'organizer_id', 'category_id', 'theme_id', 'template_id', 'title', 'slug',
        'description', 'banner_path', 'venue_name', 'venue_address', 'starts_at', 'ends_at',
        'rsvp_deadline', 'capacity', 'plus_ones_enabled', 'max_companions', 'banner',
        'visibility', 'status', 'settings',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'rsvp_deadline' => 'datetime',
            'capacity' => 'integer',
            // Deliberately not cast: null means "legacy, no event policy yet".
            'max_companions' => 'integer',
            'banner' => 'array',
            'settings' => 'array',
            'status' => EventStatus::class,
        ];
    }

    public function organizer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'organizer_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(EventCategory::class, 'category_id');
    }

    public function theme(): BelongsTo
    {
        return $this->belongsTo(Theme::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function guests(): HasMany
    {
        return $this->hasMany(Guest::class);
    }

    public function seatingTables(): HasMany
    {
        return $this->hasMany(SeatingTable::class);
    }

    public function seatingAssignments(): HasMany
    {
        return $this->hasMany(SeatingAssignment::class);
    }

    public function rsvps(): HasMany
    {
        return $this->hasMany(Rsvp::class);
    }

    public function rsvpCompanions(): HasMany
    {
        return $this->hasMany(RsvpCompanion::class);
    }

    /**
     * How many companions one invitation may register.
     *
     * The event sets the policy; a guest-level `plus_ones_allowed` can narrow
     * it for that person (but never widen it beyond the event maximum).
     */
    public function companionLimitFor(?Guest $guest = null): int
    {
        $guestLimit = max(0, (int) ($guest?->plus_ones_allowed ?? 0));

        // Null: the event never opted into the policy, so keep the original
        // per-guest allowance instead of silently removing seats.
        if ($this->plus_ones_enabled === null) {
            return $guestLimit;
        }

        if (! $this->plus_ones_enabled) {
            return 0;
        }

        $eventMax = max(1, min(20, (int) ($this->max_companions ?: 1)));

        return $guestLimit > 0 ? min($guestLimit, $eventMax) : $eventMax;
    }

    public function attendanceResponses(): HasMany
    {
        return $this->hasMany(AttendanceResponse::class);
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }

    public function checkIns(): HasMany
    {
        return $this->hasMany(CheckIn::class);
    }

    public function feedback(): HasMany
    {
        return $this->hasMany(Feedback::class);
    }

    public function scopeOwnedBy(Builder $q, int $userId): Builder
    {
        return $q->where('organizer_id', $userId);
    }

    public function scopePublished(Builder $q): Builder
    {
        return $q->where('status', EventStatus::PUBLISHED->value);
    }

    public function isRsvpOpen(): bool
    {
        if ($this->status !== EventStatus::PUBLISHED) {
            return false;
        }

        return $this->rsvp_deadline === null || $this->rsvp_deadline->isFuture();
    }

    public function isOver(): bool
    {
        $end = $this->ends_at ?? $this->starts_at;

        return $end !== null && $end->isPast();
    }
}
