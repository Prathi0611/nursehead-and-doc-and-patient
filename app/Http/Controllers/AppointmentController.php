<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\Patient;
use App\Models\Staff;
use App\Services\AuditLogger;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AppointmentController extends Controller
{
    // Find the patient record of the logged-in user
    private function currentPatient(Request $request): Patient
    {
        return Patient::where('user_id', $request->user()->id)->firstOrFail();
    }

    // Stop a patient from changing someone else's appointment
    private function ensureOwner(Appointment $appointment, Patient $patient): void
    {
        if ($appointment->patient_id != $patient->patient_id) {
            abort(403, 'This appointment is not yours.');
        }
    }

    // Check that no active appointment uses the same doctor and time
    private function ensureSlotFree(int $doctorId, string $slotStart, ?int $exceptId = null): void
    {
        $taken = Appointment::where('doctor_id', $doctorId)
            ->where('slot_start', $slotStart)
            ->whereIn('status', ['BOOKED', 'RESCHEDULED'])
            ->when($exceptId, fn ($query) => $query->where('appointment_id', '!=', $exceptId))
            ->exists();

        if ($taken) {
            abort(422, 'This slot is already booked.');
        }
    }

    // List the patient's own appointments
    public function index(Request $request)
    {
        $patient = $this->currentPatient($request);

        return Appointment::where('patient_id', $patient->patient_id)
            ->orderBy('slot_start')
            ->get();
    }

    // Book a new appointment
    public function store(Request $request)
    {
        $patient = $this->currentPatient($request);

        $data = $request->validate([
            'doctor_id' => 'required|integer|exists:staff,staff_id',
            'slot_start' => 'required|date|after:now',
            'reason' => 'nullable|string|max:255',
        ]);

        $doctor = Staff::where('staff_id', $data['doctor_id'])
            ->where('staff_type', 'DOCTOR')
            ->first();

        if (! $doctor) {
            return response()->json(['message' => 'Selected staff is not a doctor.'], 422);
        }

        $slot = Carbon::parse($data['slot_start'])->toDateTimeString();
        $this->ensureSlotFree($doctor->staff_id, $slot);

        $appointment = Appointment::create([
            'patient_id' => $patient->patient_id,
            'doctor_id' => $doctor->staff_id,
            'slot_start' => $slot,
            'status' => 'BOOKED',
        ]);

        // Saved separately so the reason is stored even if the model does not list it as fillable
        $appointment->reason = $data['reason'] ?? null;
        $appointment->save();

        AuditLogger::record($request->user()->id, 'CREATE', 'appointment', $appointment->appointment_id);

        return response()->json($appointment, 201);
    }

    // Move an appointment to a new time
    public function reschedule(Request $request, Appointment $appointment)
    {
        $patient = $this->currentPatient($request);
        $this->ensureOwner($appointment, $patient);

        if (in_array($appointment->status, ['CANCELLED', 'COMPLETED'])) {
            return response()->json(['message' => 'This appointment cannot be rescheduled.'], 422);
        }

        $data = $request->validate([
            'slot_start' => 'required|date|after:now',
        ]);

        $slot = Carbon::parse($data['slot_start'])->toDateTimeString();
        $this->ensureSlotFree($appointment->doctor_id, $slot, $appointment->appointment_id);

        $appointment->update([
            'slot_start' => $slot,
            'status' => 'RESCHEDULED',
        ]);

        AuditLogger::record($request->user()->id, 'RESCHEDULE', 'appointment', $appointment->appointment_id);

        return $appointment;
    }

    // Cancel an appointment
    public function cancel(Request $request, Appointment $appointment)
    {
        $patient = $this->currentPatient($request);
        $this->ensureOwner($appointment, $patient);

        if (in_array($appointment->status, ['CANCELLED', 'COMPLETED'])) {
            return response()->json(['message' => 'This appointment cannot be cancelled.'], 422);
        }

        $appointment->update(['status' => 'CANCELLED']);

        AuditLogger::record($request->user()->id, 'CANCEL', 'appointment', $appointment->appointment_id);

        return $appointment;
    }
}