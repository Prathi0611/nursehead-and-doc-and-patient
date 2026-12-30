<?php

namespace Database\Seeders;

use App\Models\Patient;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $now = now();

        // Users (password is hashed automatically by the User model)
        $doctorUser = User::create([
            'name' => 'Dr. Test Doctor',
            'email' => 'doctor@hms.test',
            'password' => 'Password@123',
            'role' => 'DOCTOR',
            'is_active' => true,
        ]);

        $nurseUser = User::create([
            'name' => 'Test Nurse',
            'email' => 'nurse@hms.test',
            'password' => 'Password@123',
            'role' => 'NURSE',
            'is_active' => true,
        ]);

        $managementUser = User::create([
            'name' => 'Test Management',
            'email' => 'management@hms.test',
            'password' => 'Password@123',
            'role' => 'MANAGEMENT',
            'is_active' => true,
        ]);

        $patientUser = User::create([
            'name' => 'Test Patient',
            'email' => 'patient@hms.test',
            'password' => 'Password@123',
            'role' => 'PATIENT',
            'is_active' => true,
        ]);

        // Department
        $departmentId = DB::table('departments')->insertGetId([
            'name' => 'Cardiology',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Staff (doctor and nurse)
        $doctorStaffId = DB::table('staff')->insertGetId([
            'user_id' => $doctorUser->getKey(),
            'department_id' => $departmentId,
            'staff_type' => 'DOCTOR',
            'specialization' => 'Cardiology',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('staff')->insert([
            'user_id' => $nurseUser->getKey(),
            'department_id' => $departmentId,
            'staff_type' => 'NURSE',
            'specialization' => null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Ward and beds
        $wardId = DB::table('wards')->insertGetId([
            'department_id' => $departmentId,
            'name' => 'General Ward',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach (['B-01', 'B-02', 'B-03'] as $bedNumber) {
            DB::table('beds')->insert([
                'ward_id' => $wardId,
                'bed_number' => $bedNumber,
                'status' => 'FREE',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // Patient profile
        $patient = Patient::create([
            'user_id' => $patientUser->getKey(),
            'full_name' => 'Test Patient',
            'date_of_birth' => '1990-05-15',
            'gender' => 'MALE',
            'phone' => '9999999999',
        ]);

        // Appointment for tomorrow at 10:00
        $appointmentId = DB::table('appointments')->insertGetId([
            'patient_id' => $patient->getKey(),
            'doctor_id' => $doctorStaffId,
            'slot_start' => Carbon::tomorrow()->setTime(10, 0)->toDateTimeString(),
            'status' => 'BOOKED',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Consultation linked to the appointment
        $consultationId = DB::table('consultations')->insertGetId([
            'doctor_id' => $doctorStaffId,
            'appointment_id' => $appointmentId,
            'admission_id' => null,
            'notes' => 'Chest discomfort on exertion.',
            'diagnosis' => 'Routine cardiac check.',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Prescription
        DB::table('prescriptions')->insert([
            'consultation_id' => $consultationId,
            'medicine' => 'Aspirin',
            'dosage' => '75 mg',
            'frequency' => 'Once daily',
            'duration' => '30 days',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Lab order
        DB::table('lab_orders')->insert([
            'consultation_id' => $consultationId,
            'test_name' => 'Lipid profile',
            'sample_collected_by' => null,
            'status' => 'ORDERED',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Vitals recorded by the nurse
        DB::table('vitals')->insert([
            'patient_id' => $patient->getKey(),
            'recorded_by' => $nurseUser->getKey(),
            'recorded_at' => $now->toDateTimeString(),
            'temperature' => 36.8,
            'blood_pressure' => '120/80',
            'pulse' => 72,
            'spo2' => 98,
            'weight' => 65.50,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        // Nurse heads and their nurses, one team per department
        $this->call(NurseHeadSeeder::class);
    }
}
