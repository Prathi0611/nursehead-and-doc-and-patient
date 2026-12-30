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
        Schema::create('beds', function (Blueprint $table) {
            $table->id('bed_id');
            $table->foreignId('ward_id')->constrained('wards', 'ward_id');
            $table->string('bed_number', 20);
            $table->enum('status', ['FREE', 'OCCUPIED', 'CLEANING'])->default('FREE');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('beds');
    }
};
