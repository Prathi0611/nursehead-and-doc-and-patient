<?php

namespace App\Http\Controllers;

use App\Models\Bed;
use Illuminate\Support\Facades\DB;

class BedSummaryController extends Controller
{
    // Everything a nurse needs about the patient in one bed, shown when the bed is hovered
    public function show(Bed $bed)
    {
        $stay = DB::table('admissions')
            ->join('patients', 'patients.patient_id', '=', 'admissions.patient_id')
            ->where('admissions.bed_id', $bed->bed_id)
            ->whereNull('admissions.discharged_at')
            ->first([
                'admissions.admission_id',
                'admissions.admitted_at',
                'patients.patient_id',
                'patients.full_name as name',
                'patients.gender',
                'patients.date_of_birth',
                'patients.allergies',
            ]);

        if (!$stay) {
            return response()->json(['occupied' => false]);
        }

        $vitals = DB::table('vitals')
            ->where('patient_id', $stay->patient_id)
            ->orderByDesc('recorded_at')
            ->limit(5)
            ->get(['recorded_at', 'blood_pressure', 'pulse', 'spo2', 'temperature', 'weight', 'height_cm']);

        $consultations = DB::table('consultations')
            ->join('appointments', 'appointments.appointment_id', '=', 'consultations.appointment_id')
            ->leftJoin('users as doctors', 'doctors.id', '=', 'consultations.doctor_id')
            ->where('appointments.patient_id', $stay->patient_id)
            ->orderByDesc('consultations.created_at')
            ->limit(10)
            ->get([
                'consultations.consultation_id',
                'consultations.diagnosis',
                'consultations.notes',
                'consultations.created_at',
                'doctors.name as doctor_name',
            ]);

        $prescriptions = DB::table('prescriptions')
            ->whereIn('consultation_id', $consultations->pluck('consultation_id')->all())
            ->get(['consultation_id', 'medicine', 'dosage', 'frequency', 'duration'])
            ->groupBy('consultation_id');

        $careTasks = DB::table('nursing_tasks')
            ->join('staff', 'staff.staff_id', '=', 'nursing_tasks.staff_id')
            ->join('users as nurses', 'nurses.id', '=', 'staff.user_id')
            ->where('nursing_tasks.patient_id', $stay->patient_id)
            ->where('nursing_tasks.status', 'DONE')
            ->orderByDesc('nursing_tasks.completed_at')
            ->limit(10)
            ->get([
                'nursing_tasks.task_name',
                'nursing_tasks.nurse_report',
                'nursing_tasks.completed_at',
                'nurses.name as nurse_name',
            ]);

        return response()->json([
            'occupied' => true,
            'patient' => [
                'name' => $stay->name,
                'gender' => $stay->gender,
                'date_of_birth' => $stay->date_of_birth,
                'allergies' => $stay->allergies,
                'admitted_at' => $stay->admitted_at,
            ],
            'consulting_doctor' => $consultations->first()?->doctor_name,
            'vitals' => $vitals,
            'consultations' => $consultations->map(function ($c) use ($prescriptions) {
                $c->prescriptions = $prescriptions->get($c->consultation_id, collect())->values();
                return $c;
            })->values(),
            'care_tasks' => $careTasks,
        ]);
    }
}