<?php

namespace App\Http\Controllers;

use App\Models\Consultation;
use App\Models\LabOrder;
use App\Models\Staff;
use Illuminate\Http\Request;

class LabOrderController extends Controller
{
    public function store(Request $request, Consultation $consultation)
    {
        $doctor = Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();

        if ($consultation->doctor_id != $doctor->staff_id) {
            return response()->json(['message' => 'Not your consultation.'], 403);
        }

        $data = $request->validate([
            'test_name' => 'required|string|max:120',
        ]);

        $labOrder = LabOrder::create([
            'consultation_id' => $consultation->consultation_id,
            'test_name' => $data['test_name'],
            'status' => 'ORDERED',
        ]);

        return response()->json($labOrder, 201);
    }
}