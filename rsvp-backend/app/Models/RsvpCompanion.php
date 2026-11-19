<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A named plus-one travelling with a guest's party. */
class RsvpCompanion extends Model
{
    use HasFactory;

    protected $table = 'rsvp_companions';

    protected $fillable = [
        'event_id', 'guest_id', 'name', 'email', 'phone', 'dietary_restrictions',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function guest(): BelongsTo
    {
        return $this->belongsTo(Guest::class);
    }
}
