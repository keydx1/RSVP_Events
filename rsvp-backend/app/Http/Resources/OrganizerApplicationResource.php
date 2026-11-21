<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrganizerApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $claimedElsewhere = $this->gcash_reference
            ? \App\Models\OrganizerApplication::where('gcash_reference', $this->gcash_reference)
                ->where('id', '!=', $this->id)
                ->whereIn('status', ['paid', 'pending_review'])
                ->exists()
            : false;

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'full_name' => $this->full_name,
            'valid_id_name' => $this->valid_id_name,
            'email' => $this->email,
            'phone' => $this->phone,
            'organization_name' => $this->organization_name,
            'event_types' => $this->event_types ?? [],
            'status' => $this->status,
            'status_label' => \App\Enums\OrganizerApplicationStatus::tryFrom($this->status)?->label(),
            'is_renewal' => (bool) $this->is_renewal,
            'amount' => $this->amount,
            'declared_amount' => $this->declared_amount,
            'gcash_reference' => $this->gcash_reference,
            'gcash_sender_number' => $this->gcash_sender_number,
            'proof_type' => $this->proof_type,
            'proof_uploaded_at' => $this->proof_uploaded_at?->toIso8601String(),
            'has_proof' => (bool) $this->proof_path,
            'has_valid_id' => (bool) $this->valid_id_path,
            'proof_url' => $this->proof_path ? "/api/admin/organizer-applications/{$this->id}/proof" : null,
            'valid_id_url' => $this->valid_id_path ? "/api/admin/organizer-applications/{$this->id}/valid-id" : null,
            'reference_claimed_elsewhere' => $claimedElsewhere,
            'rejection_reason' => $this->rejection_reason,
            'reviewer' => $this->whenLoaded('reviewer', fn () => $this->reviewer?->name),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'organizer_until' => $this->whenLoaded('user', fn () => $this->user?->organizer_until?->toIso8601String()),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
