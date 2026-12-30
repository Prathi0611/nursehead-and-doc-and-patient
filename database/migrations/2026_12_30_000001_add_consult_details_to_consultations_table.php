<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const COLUMNS = [
        'chief_complaints',
        'history',
        'past_medical_history',
        'examination',
        'lab_results',
        'results',
        'recommendations',
    ];

    /**
     * Run the migrations. Every consult detail is optional, so existing consultations stay valid.
     */
    public function up(): void
    {
        Schema::table('consultations', function (Blueprint $table) {
            foreach (self::COLUMNS as $column) {
                $table->text($column)->nullable();
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('consultations', function (Blueprint $table) {
            $table->dropColumn(self::COLUMNS);
        });
    }
};
