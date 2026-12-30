<?php

namespace App\Http\Controllers;

use App\Models\LabOrder;
use App\Models\LabResult;
use App\Models\Patient;
use App\Models\Vitals;

class RecordsController extends Controller
{
    // Nurses and management see the list of patients
    public function patients()
    {
        return Patient::orderBy('full_name')->get([
            'patient_id', 'full_name', 'date_of_birth', 'gender', 'phone', 'allergies',
        ]);
    }

    // Vitals history for one patient, newest first
    public function vitals(Patient $patient)
    {
        return Vitals::where('patient_id', $patient->patient_id)
            ->orderByDesc('recorded_at')
            ->get();
    }

    // The lab result recorded for one lab order, without the binary PDF content
    public function labResult(LabOrder $labOrder)
    {
        $result = LabResult::where('lab_order_id', $labOrder->lab_order_id)->first();

        if (! $result) {
            return response()->json(['message' => 'No result recorded yet.'], 404);
        }

        return $result->makeHidden(['report_content']);
    }
}