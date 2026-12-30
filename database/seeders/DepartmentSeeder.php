<?php

namespace Database\Seeders;

use App\Models\Bed;
use App\Models\Department;
use App\Models\Ward;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    public function run(): void
    {
        $cardiology = Department::create(['name' => 'Cardiology']);
        $general = Department::create(['name' => 'General Medicine']);

        $cardiacWard = Ward::create([
            'department_id' => $cardiology->department_id,
            'name' => 'Cardiac Ward A',
        ]);
        foreach (['C-01', 'C-02', 'C-03'] as $number) {
            Bed::create([
                'ward_id' => $cardiacWard->ward_id,
                'bed_number' => $number,
                'status' => 'FREE',
            ]);
        }

        $generalWard = Ward::create([
            'department_id' => $general->department_id,
            'name' => 'General Ward B',
        ]);
        foreach (['G-01', 'G-02'] as $number) {
            Bed::create([
                'ward_id' => $generalWard->ward_id,
                'bed_number' => $number,
                'status' => 'FREE',
            ]);
        }
    }
}