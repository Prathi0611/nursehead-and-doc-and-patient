<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nursing_tasks', function (Blueprint $table) {
            $table->id('task_id');
            $table->unsignedBigInteger('patient_id');
            $table->unsignedBigInteger('staff_id');
            $table->unsignedBigInteger('assigned_by');
            $table->string('task_name', 120);
            $table->text('instructions')->nullable();
            $table->enum('status', ['OPEN', 'DONE'])->default('OPEN');
            $table->text('nurse_report')->nullable();
            $table->string('bed_decision', 30)->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->foreign('patient_id')->references('patient_id')->on('patients')->cascadeOnDelete();
            $table->foreign('staff_id')->references('staff_id')->on('staff')->cascadeOnDelete();
            $table->index(['staff_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nursing_tasks');
    }
};