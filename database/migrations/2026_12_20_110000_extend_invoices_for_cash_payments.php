<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE invoices MODIFY status ENUM('UNPAID','PENDING_VERIFICATION','PAID') NOT NULL DEFAULT 'UNPAID'");

        Schema::table('invoices', function (Blueprint $table) {
            $table->unsignedBigInteger('created_by')->nullable()->after('status');
            $table->timestamp('paid_at')->nullable()->after('created_by');
            $table->string('receipt_no', 30)->nullable()->unique()->after('paid_at');
        });
    }

    public function down(): void
    {
        DB::table('invoices')->where('status', 'PENDING_VERIFICATION')->update(['status' => 'UNPAID']);

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['created_by', 'paid_at', 'receipt_no']);
        });

        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE invoices MODIFY status ENUM('UNPAID','PAID') NOT NULL DEFAULT 'UNPAID'");
    }
};