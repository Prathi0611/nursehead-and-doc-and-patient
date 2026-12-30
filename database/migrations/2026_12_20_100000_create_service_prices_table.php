<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_prices', function (Blueprint $table) {
            $table->id('service_price_id');
            $table->string('name', 150);
            $table->enum('category', ['CONSULTATION', 'TEST', 'MEDICINE', 'OTHER']);
            // Optional link to a department, for example a consultation fee for Cardiology.
            $table->unsignedBigInteger('department_id')->nullable();
            $table->decimal('unit_price', 10, 2);
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_prices');
    }
};