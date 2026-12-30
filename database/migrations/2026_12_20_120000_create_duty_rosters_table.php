<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('duty_rosters', function (Blueprint $table) {
            $table->id('roster_id');
            $table->unsignedBigInteger('staff_id');
            $table->unsignedBigInteger('created_by');
            $table->date('shift_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->foreign('staff_id')->references('staff_id')->on('staff')->cascadeOnDelete();
            $table->index(['staff_id', 'shift_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('duty_rosters');
    }
};