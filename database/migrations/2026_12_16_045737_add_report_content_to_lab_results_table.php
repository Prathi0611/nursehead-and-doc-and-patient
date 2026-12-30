<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lab_results', function (Blueprint $table) {
            $table->string('report_mime', 50)->nullable()->after('report_file');
        });

        // LONGBLOB holds files up to 4 GB on MySQL; other databases get their own binary type.
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE lab_results ADD report_content LONGBLOB NULL AFTER report_mime');
        } else {
            Schema::table('lab_results', function (Blueprint $table) {
                $table->binary('report_content')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::table('lab_results', function (Blueprint $table) {
            $table->dropColumn(['report_mime', 'report_content']);
        });
    }
};