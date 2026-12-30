<?php

namespace App\Http\Controllers;

use App\Models\Patient;
use App\Models\Staff;
use App\Models\Vitals;
use Illuminate\Http\Request;

class VitalsController extends Controller
{
    // A nurse records vitals for a patient
    public function store(Request $request, Patient $patient)
    {
        $nurse = Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'NURSE')
            ->firstOrFail();

        $data = $request->validate([
            'temperature' => 'required|numeric|between:30,45',
            'blood_pressure' => 'required|string|max:10',
            'pulse' => 'required|integer|between:30,250',
            'spo2' => 'required|integer|between:50,100',
            'weight' => 'nullable|numeric|between:0,500',
            'height_cm' => 'nullable|numeric|between:30,260',
        ]);

        $vitals = Vitals::create(array_merge($data, [
            'patient_id' => $patient->patient_id,
            'recorded_by' => $nurse->staff_id,
            'recorded_at' => now(),
        ]));

        return response()->json($vitals, 201);
    }
}