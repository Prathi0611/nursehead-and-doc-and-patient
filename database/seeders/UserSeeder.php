<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Patient;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // The User model hashes the password automatically, so pass plain text.
        $password = 'Password@123';
        $cardiology = Department::where('name', 'Cardiology')->firstOrFail();

        $doctorUser = User::create([
            'name' => 'Dr. Test Doctor',
            'email' => 'doctor@hms.test',
            'password' => $password,
            'role' => 'DOCTOR',
            'is_active' => true,
        ]);
        Staff::create([
            'user_id' => $doctorUser->id,
            'department_id' => $cardiology->department_id,
            'staff_type' => 'DOCTOR',
            'specialization' => 'Cardiologist',
        ]);

        $nurseUser = User::create([
            'name' => 'Test Nurse',
            'email' => 'nurse@hms.test',
            'password' => $password,
            'role' => 'NURSE',
            'is_active' => true,
        ]);
        Staff::create([
            'user_id' => $nurseUser->id,
            'department_id' => $cardiology->department_id,
            'staff_type' => 'NURSE',
            'specialization' => null,
        ]);

        User::create([
            'name' => 'Test Management',
            'email' => 'management@hms.test',
            'password' => $password,
            'role' => 'MANAGEMENT',
            'is_active' => true,
        ]);

        $patientUser = User::create([
            'name' => 'Test Patient',
            'email' => 'patient@hms.test',
            'password' => $password,
            'role' => 'PATIENT',
            'is_active' => true,
        ]);
        Patient::create([
            'user_id' => $patientUser->id,
            'full_name' => 'Test Patient',
            'date_of_birth' => '1990-01-01',
            'gender' => 'Male',
            'phone' => '9876543210',
        ]);
    }
}