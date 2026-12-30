<?php

namespace App\Http\Controllers;
use App\Services\AuditLogger;
use App\Models\User;      // AUDIT_LOGGER_LINE
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    /**
     * GET /users
     */
    public function users()
    {
        return User::orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'is_active']);
    }

    /**
     * POST /users
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'name'           => ['required', 'string', 'max:255'],
            'email'          => ['required', 'email', 'max:255', 'unique:users,email'],
            'password'       => ['required', 'string', 'min:8'],
            'role'           => ['required', Rule::in(['MANAGEMENT', 'DOCTOR', 'NURSE', 'PATIENT'])],
            'department_id'  => ['required_if:role,DOCTOR,NURSE', 'nullable', 'integer', 'exists:departments,department_id'],
            'specialization' => ['nullable', 'string', 'max:255'],
        ]);

        $user = DB::transaction(function () use ($data, $request) {
            $user = User::create([
                'name'      => $data['name'],
                'email'     => $data['email'],
                'password'  => Hash::make($data['password']),
                'role'      => $data['role'],
                'is_active' => true,
            ]);

            if (in_array($data['role'], ['DOCTOR', 'NURSE'], true)) {
                DB::table('staff')->insert([
                    'user_id'        => $user->id,
                    'department_id'  => $data['department_id'],
                    'staff_type'     => $data['role'],
                    'specialization' => $data['specialization'] ?? null,
                    'created_at'     => now(),
                    'updated_at'     => now(),
                ]);
            }

            AuditLogger::record($request->user()->id, 'CREATE', 'user', $user->id);

            return $user;
        });

        return response()->json(
            $user->only(['id', 'name', 'email', 'role', 'is_active']),
            201
        );
    }

    /**
     * PATCH /users/{user}
     */
    public function update(Request $request, User $user)
    {
        $data = $request->validate([
            'name'      => ['sometimes', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $user->update($data);
        AuditLogger::record($request->user()->id, 'UPDATE', 'user', $user->id);

        return response()->json(
            $user->only(['id', 'name', 'email', 'role', 'is_active'])
        );
    }

    /**
     * GET /admin/appointments
     */
    public function appointments()
    {
        return DB::table('appointments as a')
            ->join('patients as p', 'p.patient_id', '=', 'a.patient_id')
            ->join('staff as s', 's.staff_id', '=', 'a.doctor_id')
            ->join('users as d', 'd.id', '=', 's.user_id')
            ->orderByDesc('a.slot_start')
            ->get([
                'a.appointment_id',
                'p.full_name as patient_name',
                'd.name as doctor_name',
                'a.slot_start',
                'a.status',
            ]);
    }
}