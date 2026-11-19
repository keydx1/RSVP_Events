<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceResponse extends Model
{
    use HasFactory;

    protected $fillable = [
        'event_id', 'guest_id', 'template_id', 'attendee_name', 'name_key',
        'status', 'companion_count', 'reason', 'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'companion_count' => 'integer',
            'submitted_at' => 'datetime',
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

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }
}
