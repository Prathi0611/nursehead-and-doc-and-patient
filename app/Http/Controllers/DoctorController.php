<?php

namespace App\Http\Controllers;

use App\Models\Staff;
use Illuminate\Http\Request;

class DoctorController extends Controller
{
    // Any logged-in user can search doctors by name, with an optional department filter
    public function index(Request $request)
    {
        $search = $request->query('search');

        $doctors = Staff::query()
            ->join('users', 'users.id', '=', 'staff.user_id')
            ->join('departments', 'departments.department_id', '=', 'staff.department_id')
            ->where('staff.staff_type', 'DOCTOR')
            ->where('users.is_active', true)
            ->when($search, fn ($query) => $query->where('users.name', 'like', '%' . $search . '%'))
            ->orderBy('users.name')
            ->get([
                'staff.staff_id',
                'users.name',
                'staff.specialization',
                'departments.name as department',
            ]);

        return response()->json($doctors);
    }
}