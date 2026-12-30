<?php

namespace App\Http\Controllers;

use App\Models\Consultation;
use App\Models\Prescription;
use App\Models\Staff;
use Illuminate\Http\Request;

class PrescriptionController extends Controller
{
    // A doctor adds a prescription to one of their own consultations
    public function store(Request $request, Consultation $consultation)
    {
        $doctor = Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();

        if ($consultation->doctor_id != $doctor->staff_id) {
            return response()->json(['message' => 'Not your consultation.'], 403);
        }

        $data = $request->validate([
            'medicine' => 'required|string|max:120',
            'dosage' => 'required|string|max:60',
            'frequency' => 'required|string',
            'duration' => 'required|string|max:60',
        ]);

        $data['consultation_id'] = $consultation->consultation_id;

        $prescription = Prescription::create($data);

        return response()->json($prescription, 201);
    }
}