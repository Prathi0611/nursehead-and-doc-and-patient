<?php

namespace App\Services;

use App\Models\AuditLog;

class AuditLogger
{
    public static function record(int $userId, string $action, string $entityName, int $entityId): void
    {
        AuditLog::create([
            'user_id' => $userId,
            'action' => $action,
            'entity_name' => $entityName,
            'entity_id' => $entityId,
            'created_at' => now(),
        ]);
    }
}