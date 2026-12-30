<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE nursing_tasks MODIFY status ENUM('OPEN', 'IN_PROGRESS', 'DONE') NOT NULL DEFAULT 'OPEN'");
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') DB::statement("UPDATE nursing_tasks SET status = 'OPEN' WHERE status = 'IN_PROGRESS'");
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE nursing_tasks MODIFY status ENUM('OPEN', 'DONE') NOT NULL DEFAULT 'OPEN'");
    }
};