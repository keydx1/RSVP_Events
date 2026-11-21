<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OrganizerApplication extends Model
{
    protected $fillable = [
        'user_id',
        'application_token',
        'full_name',
        'email',
        'phone',
        'organization_name',
        'event_types',
        'valid_id_path',
        'valid_id_name',
        'proof_path',
        'proof_type',
        'proof_hash',
        'gcash_reference',
        'gcash_sender_number',
        'declared_amount',
        'amount',
        'is_renewal',
        'proof_uploaded_at',
        'status',
        'rejection_reason',
        'reviewed_by',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'event_types' => 'array',
            'is_renewal' => 'boolean',
            'declared_amount' => 'integer',
            'amount' => 'integer',
            'proof_uploaded_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function hasVerifiedProof(): bool
    {
        return $this->proof_path
            && $this->proof_type === 'gcash_receipt'
            && $this->gcash_reference;
    }

    public function isOpen(): bool
    {
        return in_array($this->status, ['payment_pending', 'pending_review'], true);
    }
}
