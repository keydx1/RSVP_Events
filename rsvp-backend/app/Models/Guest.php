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
        'event_id', 'user_id', 'name', 'email', 'phone', 'group_name',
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
        });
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

    public function feedback(): HasOne
    {
        return $this->hasOne(Feedback::class);
    }

    public function checkIns()
    {
        return $this->hasMany(CheckIn::class);
    }
}
