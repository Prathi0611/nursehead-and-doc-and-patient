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
        Schema::create('lab_orders', function (Blueprint $table) {
            $table->id('lab_order_id');
            $table->foreignId('consultation_id')->constrained('consultations', 'consultation_id')->cascadeOnDelete();
            $table->string('test_name', 150);
            $table->foreignId('sample_collected_by')->nullable()->constrained('staff', 'staff_id')->nullOnDelete();
            $table->enum('status', ['ORDERED', 'COLLECTED', 'REPORTED'])->default('ORDERED');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('lab_orders');
    }
};