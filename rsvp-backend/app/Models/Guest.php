<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Guest extends Model
{
    use HasFactory;

    protected $fillable = [
        'event_id', 'guest_number', 'user_id', 'name', 'email', 'phone', 'group_name',
        'plus_ones_allowed', 'invitation_token', 'invited_at', 'import_batch_id',
    ];

    protected function casts(): array
    {
        return [
            'invited_at' => 'datetime',
            'plus_ones_allowed' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Guest $guest) {
            if (empty($guest->invitation_token)) {
                $guest->invitation_token = Str::random(48);
            }

            if (empty($guest->guest_number) && $guest->event_id) {
                $guest->guest_number = static::nextGuestNumber((int) $guest->event_id);
            }
        });
    }

    /**
     * The next per-event guest number, e.g. G-001.
     *
     * Numbers are sequential within an event and never reused, so a deleted
     * guest leaves a gap rather than shifting every later number. The unique
     * (event_id, guest_number) index is the last line of defence against a
     * duplicate; the loop below skips anything already taken.
     */
    public static function nextGuestNumber(int $eventId): string
    {
        $highest = static::where('event_id', $eventId)
            ->whereNotNull('guest_number')
            ->pluck('guest_number')
            ->reduce(function (int $carry, string $number) {
                // "G-012" → 12; ignore anything unexpected instead of failing.
                return max($carry, (int) preg_replace('/\D+/', '', $number));
            }, 0);

        $next = $highest + 1;
        $candidate = sprintf('G-%03d', $next);

        while (static::where('event_id', $eventId)->where('guest_number', $candidate)->exists()) {
            $next++;
            $candidate = sprintf('G-%03d', $next);
        }

        return $candidate;
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function rsvp(): HasOne
    {
        return $this->hasOne(Rsvp::class);
    }

    public function companions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(RsvpCompanion::class);
    }

    public function seatAssignment(): HasOne
    {
        return $this->hasOne(SeatingAssignment::class);
    }

    public function feedback(): HasOne
    {
        return $this->hasOne(Feedback::class);
    }

    public function checkIns()
    {
        return $this->hasMany(CheckIn::class);
    }
}
