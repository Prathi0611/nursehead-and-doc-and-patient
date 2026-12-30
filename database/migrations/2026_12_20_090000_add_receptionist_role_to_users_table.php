<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE users MODIFY role ENUM('PATIENT','DOCTOR','NURSE','MANAGEMENT','RECEPTIONIST') NOT NULL DEFAULT 'PATIENT'");
    }

    public function down(): void
    {
        // Any receptionist account falls back to PATIENT before the enum shrinks.
        DB::table('users')->where('role', 'RECEPTIONIST')->update(['role' => 'PATIENT']);

        if (DB::getDriverName() === 'mysql') DB::statement("ALTER TABLE users MODIFY role ENUM('PATIENT','DOCTOR','NURSE','MANAGEMENT') NOT NULL DEFAULT 'PATIENT'");
    }
};