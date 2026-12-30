<?php

namespace App\Http\Controllers;

use App\Models\Patient;
use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MedicalRecordController extends Controller
{
    /** Consultations written by the signed-in doctor, newest first. */
    public function doctorRecords(Request $request)
    {
        $staff = Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();

        return $this->withPrescriptions(
            $this->baseQuery()->where('consultations.doctor_id', $staff->staff_id)->get()
        );
    }

    /** Consultations for the signed-in patient, newest first. */
    public function patientRecords(Request $request)
    {
        $patient = Patient::where('user_id', $request->user()->id)->firstOrFail();

        return $this->withPrescriptions(
            $this->baseQuery()->where('appointments.patient_id', $patient->patient_id)->get()
        );
    }

    private function baseQuery()
    {
        return DB::table('consultations')
            ->join('appointments', 'appointments.appointment_id', '=', 'consultations.appointment_id')
            ->join('patients', 'patients.patient_id', '=', 'appointments.patient_id')
            ->join('staff', 'staff.staff_id', '=', 'consultations.doctor_id')
            ->join('users as doctor_users', 'doctor_users.id', '=', 'staff.user_id')
            ->orderByDesc('consultations.created_at')
            ->orderByDesc('consultations.consultation_id')
            ->select([
                'consultations.consultation_id as id',
                'consultations.doctor_id',
                'consultations.diagnosis',
                'consultations.notes',
                DB::raw('DATE(consultations.created_at) as date'),
                'consultations.created_at as recorded_at',
                'patients.patient_id as patient_id',
                'patients.user_id as patient_user_id',
                'patients.full_name as patient_name',
                'doctor_users.name as doctor_name',
            ]);
    }

    /** Attaches each consultation's prescriptions, using one extra query. */
    private function withPrescriptions($consultations)
    {
        $prescriptions = DB::table('prescriptions')
            ->whereIn('consultation_id', $consultations->pluck('id'))
            ->get(['consultation_id', 'medicine', 'dosage', 'frequency', 'duration'])
            ->groupBy('consultation_id');

        return $consultations->map(function ($c) use ($prescriptions) {
            $c->prescriptions = ($prescriptions[$c->id] ?? collect())->map(fn ($p) => [
                'medicine' => $p->medicine,
                'dosage' => $p->dosage,
                'frequency' => $p->frequency,
                'duration' => $p->duration,
            ])->values();

            return $c;
        })->values();
    }
}