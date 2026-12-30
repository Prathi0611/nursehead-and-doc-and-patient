<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Patient;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ReceptionController extends Controller
{
    // GET /api/reception/patients
    public function patients(): JsonResponse
    {
        $patients = DB::table('patients')
            ->select('patient_id', 'user_id', 'full_name', 'phone')
            ->orderBy('full_name')
            ->get();

        return response()->json($patients);
    }

    // POST /api/reception/patients
    // Creates the login account and the patients row together, so one can't exist without the other.
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'phone' => ['required', 'regex:/^[0-9]{10}$/'],
            'date_of_birth' => ['required', 'date', 'before:today'],
            'gender' => ['required', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:255'],
            'allergies' => ['nullable', 'string', 'max:255'],
            'emergency_contact' => ['nullable', 'string', 'max:255'],
        ]);

        $patient = DB::transaction(function () use ($data, $request) {
            $user = new User();
            $user->name = $data['full_name'];
            $user->email = $data['email'];
            $user->password = Hash::make($data['password']);
            $user->role = 'PATIENT';
            $user->is_active = true;
            $user->save();

            $patient = new Patient();
            $patient->user_id = $user->id;
            $patient->full_name = $data['full_name'];
            $patient->date_of_birth = $data['date_of_birth'];
            $patient->gender = $data['gender'];
            $patient->phone = $data['phone'];
            $patient->address = $data['address'] ?? null;
            $patient->allergies = $data['allergies'] ?? null;
            $patient->emergency_contact = $data['emergency_contact'] ?? null;
            $patient->save();

            AuditLogger::record($request->user()->id, 'PATIENT_REGISTERED', 'patient', $patient->patient_id);

            return $patient;
        });

        return response()->json([
            'patient_id' => $patient->patient_id,
            'user_id' => $patient->user_id,
            'full_name' => $patient->full_name,
            'phone' => $patient->phone,
        ], 201);
    }

    // GET /api/reception/appointments
    public function appointments(): JsonResponse
    {
        $rows = DB::table('appointments as a')
            ->join('patients as p', 'p.patient_id', '=', 'a.patient_id')
            ->join('staff as s', 's.staff_id', '=', 'a.doctor_id')
            ->join('users as du', 'du.id', '=', 's.user_id')
            ->select(
                'a.appointment_id',
                'a.patient_id',
                'a.doctor_id',
                'p.full_name as patient_name',
                'du.name as doctor_name',
                'a.slot_start',
                'a.status',
                'a.reason',
                'a.checked_in_at'
            )
            ->orderBy('a.slot_start')
            ->get();

        return response()->json($rows);
    }

    // POST /api/reception/appointments
    // Walk-in booking: the patient is already in the building, so it is checked in immediately.
    public function book(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'integer', 'exists:patients,patient_id'],
            'doctor_id' => ['required', 'integer', 'exists:staff,staff_id'],
            'slot_start' => ['required', 'date', 'after:now'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $isDoctor = DB::table('staff')
            ->where('staff_id', $data['doctor_id'])
            ->where('staff_type', 'DOCTOR')
            ->exists();

        if (! $isDoctor) {
            return response()->json(['message' => 'Selected staff member is not a doctor.'], 422);
        }

        $slotTaken = Appointment::where('doctor_id', $data['doctor_id'])
            ->where('slot_start', $data['slot_start'])
            ->whereIn('status', ['BOOKED', 'RESCHEDULED'])
            ->exists();

        if ($slotTaken) {
            return response()->json(['message' => 'This slot is already booked.'], 422);
        }

        $appointment = new Appointment();
        $appointment->patient_id = $data['patient_id'];
        $appointment->doctor_id = $data['doctor_id'];
        $appointment->slot_start = $data['slot_start'];
        $appointment->status = 'BOOKED';
        $appointment->reason = $data['reason'] ?? null;
        $appointment->checked_in_at = now();
        $appointment->save();

        AuditLogger::record($request->user()->id, 'WALKIN_BOOKED', 'appointment', $appointment->appointment_id);

        return response()->json($appointment, 201);
    }

    // PATCH /api/reception/appointments/{appointment}/check-in
    public function checkIn(Request $request, Appointment $appointment): JsonResponse
    {
        if (! in_array($appointment->status, ['BOOKED', 'RESCHEDULED'], true)) {
            return response()->json(['message' => 'Only a booked appointment can be checked in.'], 422);
        }

        if ($appointment->checked_in_at === null) {
            $appointment->checked_in_at = now();
            $appointment->save();

            AuditLogger::record($request->user()->id, 'PATIENT_CHECKED_IN', 'appointment', $appointment->appointment_id);
        }

        return response()->json($appointment);
    }
}