<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE beds MODIFY status ENUM('FREE','OCCUPIED','CLEANING','MAINTENANCE') NOT NULL DEFAULT 'FREE'");

        Schema::table('beds', function (Blueprint $table) {
            $table->string('bed_type', 30)->default('General')->after('daily_rate');
        });
    }

    public function down(): void
    {
        Schema::table('beds', function (Blueprint $table) {
            $table->dropColumn('bed_type');
        });

        DB::table('beds')->where('status', 'MAINTENANCE')->update(['status' => 'CLEANING']);
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE beds MODIFY status ENUM('FREE','OCCUPIED','CLEANING') NOT NULL DEFAULT 'FREE'");
    }
};