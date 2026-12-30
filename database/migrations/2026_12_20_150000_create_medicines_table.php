<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medicines', function (Blueprint $table) {
            $table->id('medicine_id');
            $table->string('code', 20)->unique();
            $table->string('name', 150);
            $table->string('category', 80)->default('General');
            $table->unsignedInteger('stock')->default(0);
            $table->unsignedInteger('reorder_level')->default(0);
            $table->decimal('unit_price', 10, 2);
            $table->string('expiry', 7)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        $now = now();
        DB::table('medicines')->insert([
            ['code' => 'MED-01', 'name' => 'Telmisartan 40mg', 'category' => 'Cardiovascular', 'stock' => 240, 'reorder_level' => 50, 'unit_price' => 12, 'expiry' => '2027-08', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'MED-02', 'name' => 'Atorvastatin 10mg', 'category' => 'Lipid Lowering', 'stock' => 185, 'reorder_level' => 50, 'unit_price' => 15, 'expiry' => '2027-11', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'MED-03', 'name' => 'Paracetamol 650mg', 'category' => 'Analgesic', 'stock' => 42, 'reorder_level' => 60, 'unit_price' => 4, 'expiry' => '2027-05', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'MED-04', 'name' => 'Amlodipine 5mg', 'category' => 'Cardiovascular', 'stock' => 160, 'reorder_level' => 40, 'unit_price' => 8, 'expiry' => '2027-09', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'MED-05', 'name' => 'Azithromycin 500mg', 'category' => 'Antibiotic', 'stock' => 28, 'reorder_level' => 35, 'unit_price' => 28, 'expiry' => '2027-03', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'MED-06', 'name' => 'Pantoprazole 40mg', 'category' => 'Gastrointestinal', 'stock' => 310, 'reorder_level' => 50, 'unit_price' => 9, 'expiry' => '2028-01', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('medicines');
    }
};
