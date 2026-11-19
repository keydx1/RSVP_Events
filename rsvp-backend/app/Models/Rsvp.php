<?php

namespace App\Models;

use App\Enums\RsvpStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Rsvp extends Model
{
    use HasFactory;

    protected $table = 'rsvps';

    protected $fillable = [
        'event_id', 'guest_id', 'status', 'guest_count', 'dietary_restrictions', 'message', 'decline_reason', 'responded_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => RsvpStatus::class,
            'guest_count' => 'integer',
            'responded_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }

    public function ticket(): HasOne
    {
        return $this->hasOne(Ticket::class);
    }

    public function companions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(RsvpCompanion::class, 'guest_id', 'guest_id');
    }
}
