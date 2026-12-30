<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nursing_tasks', function (Blueprint $table) {
            $table->string('source', 10)->default('DOCTOR')->after('assigned_by');
        });
    }

    public function down(): void
    {
        Schema::table('nursing_tasks', function (Blueprint $table) {
            $table->dropColumn('source');
        });
    }
};