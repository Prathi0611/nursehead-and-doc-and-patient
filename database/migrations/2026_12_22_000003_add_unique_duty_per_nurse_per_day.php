<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('duty_rosters', function (Blueprint $table) {
            $table->unique(['staff_id', 'shift_date'], 'duty_rosters_staff_date_unique');
        });
    }

    public function down(): void
    {
        Schema::table('duty_rosters', function (Blueprint $table) {
            $table->dropUnique('duty_rosters_staff_date_unique');
        });
    }
};