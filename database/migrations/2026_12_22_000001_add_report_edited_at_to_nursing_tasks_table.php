<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nursing_tasks', function (Blueprint $table) {
            $table->timestamp('report_edited_at')->nullable()->after('nurse_report');
        });
    }

    public function down(): void
    {
        Schema::table('nursing_tasks', function (Blueprint $table) {
            $table->dropColumn('report_edited_at');
        });
    }
};