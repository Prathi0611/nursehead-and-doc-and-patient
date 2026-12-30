<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * One nurse head and two nurses for each of the five departments.
 * Each head signs in to the Nurse Head portal and sees only their own department.
 */
class NurseHeadSeeder extends Seeder
{
    private const PASSWORD = 'Password@123';

    private const TEAMS = [
        ['department' => 'Cardiology', 'head' => 'Sunita Rao', 'nurses' => ['Anil Kumar', 'Priya Nair']],
        ['department' => 'General Medicine', 'head' => 'Lakshmi Iyer', 'nurses' => ['Deepa Raj', 'Arun Thomas']],
        ['department' => 'Oncology', 'head' => 'Mary Joseph', 'nurses' => ['Ramesh Gupta', 'Fatima Khan']],
        ['department' => 'Gynaecology', 'head' => 'Geetha Menon', 'nurses' => ['Shalini Das', 'Kavitha Rao']],
        ['department' => 'Dermatology', 'head' => 'Usha Devi', 'nurses' => ['Vijay Anand', 'Lavanya Prasad']],
    ];

    public function run(): void
    {
        foreach (self::TEAMS as $team) {
            $department = Department::firstOrCreate(['name' => $team['department']]);
            $slug = strtolower(explode(' ', $team['head'])[0]);

            $this->createNurse($team['head'], "{$slug}.head@hms.test", $department->department_id, true);

            foreach ($team['nurses'] as $name) {
                $nurseSlug = strtolower(str_replace(' ', '.', $name));
                $this->createNurse($name, "{$nurseSlug}@hms.test", $department->department_id, false);
            }
        }
    }

    private function createNurse(string $name, string $email, int $departmentId, bool $isHead): void
    {
        $user = User::updateOrCreate(
            ['email' => $email],
            ['name' => $name, 'password' => self::PASSWORD, 'role' => 'NURSE', 'is_active' => true]
        );

        Staff::updateOrCreate(
            ['user_id' => $user->id],
            ['department_id' => $departmentId, 'staff_type' => 'NURSE', 'is_head' => $isHead]
        );
    }
}
