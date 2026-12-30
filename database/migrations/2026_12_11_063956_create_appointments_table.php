<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->id('appointment_id');
            $table->foreignId('patient_id')->constrained('patients', 'patient_id')->cascadeOnDelete();
            $table->foreignId('doctor_id')->constrained('staff', 'staff_id');
            $table->dateTime('slot_start');
            $table->enum('status', ['BOOKED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED'])->default('BOOKED');
            $table->timestamps();

            $table->index(['doctor_id', 'slot_start']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};