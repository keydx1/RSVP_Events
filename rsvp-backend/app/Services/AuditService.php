<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class AuditService
{
    /**
     * Record an auditable write (§5.2 / §12 Audit).
     */
    public function log(string $action, ?Model $entity = null, array $old = [], array $new = []): AuditLog
    {
        $request = request();

        $actorId = Auth::id();

        // A session can outlive the account it points at: an admin deleted the
        // user, or the database was re-seeded. The audit row must still be
        // written, so a vanished actor is stored as "no user" instead of
        // failing the whole request with a foreign key error.
        if ($actorId !== null && ! User::whereKey($actorId)->exists()) {
            $actorId = null;
        }

        return AuditLog::create([
            'user_id' => $actorId,
            'action' => $action,
            'entity_type' => $entity ? $entity::class : null,
            'entity_id' => $entity?->getKey(),
            'old_values' => $old ?: null,
            'new_values' => $new ?: null,
            'ip_address' => $request?->ip(),
            'user_agent' => substr((string) $request?->userAgent(), 0, 500) ?: null,
        ]);
    }

    /** Diff two attribute sets so only touched keys are stored. */
    public function changes(Model $model): array
    {
        $changes = [];
        foreach ($model->getDirty() as $key => $value) {
            $changes[$key] = [$model->getOriginal($key), $value];
        }

        return $changes;
    }
}
