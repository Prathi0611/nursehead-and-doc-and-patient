<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Staff;
use App\Services\AuditLogger;
use Illuminate\Http\Request;

class ConsultationController extends Controller
{
    // Find the staff record of the logged-in doctor
    private function currentDoctor(Request $request): Staff
    {
        return Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();
    }

    // List this doctor's consultations
    public function index(Request $request)
    {
        $doctor = $this->currentDoctor($request);

        return Consultation::where('doctor_id', $doctor->staff_id)
            ->orderByDesc('consultation_id')
            ->get();
    }

    // Create a consultation for one of this doctor's scheduled appointments
    public function store(Request $request)
    {
        $doctor = $this->currentDoctor($request);

        $data = $request->validate([
            'appointment_id' => 'required|integer|exists:appointments,appointment_id',
            'notes' => 'required|string',
            'diagnosis' => 'required|string|max:255',
            'chief_complaints' => 'nullable|string|max:2000',
            'history' => 'nullable|string|max:2000',
            'past_medical_history' => 'nullable|string|max:2000',
            'examination' => 'nullable|string|max:2000',
            'lab_results' => 'nullable|string|max:2000',
            'results' => 'nullable|string|max:2000',
            'recommendations' => 'nullable|string|max:2000',
        ]);

        $appointment = Appointment::findOrFail($data['appointment_id']);

        if ($appointment->doctor_id != $doctor->staff_id) {
            return response()->json(['message' => 'This appointment is not yours.'], 403);
        }

        // Only a scheduled appointment can receive a consultation. Once one is saved,
        // the appointment is COMPLETED, so a repeated save is rejected.
        if (! in_array($appointment->status, ['BOOKED', 'RESCHEDULED'], true)) {
            return response()->json(['message' => 'A consultation can only be saved for a scheduled appointment.'], 422);
        }

        $consultation = Consultation::create([
            'doctor_id' => $doctor->staff_id,
            'appointment_id' => $appointment->appointment_id,
            'notes' => $data['notes'],
            'diagnosis' => $data['diagnosis'],
            'chief_complaints' => $data['chief_complaints'] ?? null,
            'history' => $data['history'] ?? null,
            'past_medical_history' => $data['past_medical_history'] ?? null,
            'examination' => $data['examination'] ?? null,
            'lab_results' => $data['lab_results'] ?? null,
            'results' => $data['results'] ?? null,
            'recommendations' => $data['recommendations'] ?? null,
        ]);

        AuditLogger::record($request->user()->id, 'CREATE', 'consultation', $consultation->consultation_id);

        return response()->json($consultation, 201);
    }

    // Show one consultation, only if this doctor created it
    public function show(Request $request, Consultation $consultation)
    {
        $doctor = $this->currentDoctor($request);

        if ($consultation->doctor_id != $doctor->staff_id) {
            return response()->json(['message' => 'Not your consultation.'], 403);
        }

        return $consultation;
    }
}