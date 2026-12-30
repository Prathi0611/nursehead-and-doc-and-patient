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
        Schema::create('lab_results', function (Blueprint $table) {
            $table->id('lab_result_id');
            $table->foreignId('lab_order_id')->unique()->constrained('lab_orders', 'lab_order_id')->cascadeOnDelete();
            $table->text('result')->nullable();
            $table->string('report_file')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('staff', 'staff_id')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('lab_results');
    }
};
