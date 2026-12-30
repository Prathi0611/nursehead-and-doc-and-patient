<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DoctorAppointmentController extends Controller
{
    /** Returns the signed-in doctor's appointments, earliest first. */
    public function index(Request $request)
    {
        $staff = $this->doctorFor($request);

        $appointments = DB::table('appointments')
            ->join('patients', 'patients.patient_id', '=', 'appointments.patient_id')
            ->where('appointments.doctor_id', $staff->staff_id)
            ->orderBy('appointments.slot_start')
            ->get([
                'appointments.appointment_id',
                'appointments.doctor_id',
                'appointments.patient_id',
                'patients.full_name as patient_name',
                'appointments.slot_start',
                'appointments.status',
                'appointments.reason',
            ]);

        return response()->json($appointments);
    }

    /** Marks one of this doctor's scheduled appointments as completed. */
    public function complete(Request $request, Appointment $appointment)
    {
        $staff = $this->doctorFor($request);

        abort_unless((int) $appointment->doctor_id === (int) $staff->staff_id, 403, 'This is not your appointment.');
        abort_unless(in_array($appointment->status, ['BOOKED', 'RESCHEDULED'], true), 422, 'Only scheduled appointments can be completed.');

        $appointment->status = 'COMPLETED';
        $appointment->save();

        return response()->json($appointment);
    }

    private function doctorFor(Request $request): Staff
    {
        return Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();
    }
}