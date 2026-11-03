<?php

namespace App\Services;

use App\Models\AuditLog;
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

        return AuditLog::create([
            'user_id' => Auth::id(),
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
