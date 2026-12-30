<?php

namespace App\Http\Controllers;

use App\Models\Consultation;
use App\Models\LabOrder;
use App\Models\LabResult;
use App\Models\Staff;
use App\Services\AuditLogger;
use Illuminate\Http\Request;

class LabResultController extends Controller
{
    // A doctor records the result of a lab order and uploads the PDF report
    public function store(Request $request, LabOrder $labOrder)
    {
        $doctor = Staff::where('user_id', $request->user()->id)
            ->where('staff_type', 'DOCTOR')
            ->firstOrFail();

        $consultation = Consultation::findOrFail($labOrder->consultation_id);

        if ($consultation->doctor_id != $doctor->staff_id) {
            return response()->json(['message' => 'Not your consultation.'], 403);
        }

        $data = $request->validate([
            'result' => 'required|string',
            'report' => 'required|file|mimes:pdf|max:10240',
        ]);

        $file = $request->file('report');

        $labResult = LabResult::create([
            'lab_order_id' => $labOrder->lab_order_id,
            'result' => $data['result'],
            'report_file' => $file->getClientOriginalName(),
            'report_mime' => 'application/pdf',
            'report_content' => file_get_contents($file->getRealPath()),
            'reviewed_by' => $doctor->staff_id,
        ]);

        $labOrder->update(['status' => 'REPORTED']);

        AuditLogger::record($request->user()->id, 'CREATE', 'lab_result', $labResult->lab_result_id);

        return response()->json($labResult, 201);
    }

    // Doctors and management download the stored PDF
    public function report(LabResult $labResult)
    {
        return response($labResult->report_content, 200)
            ->header('Content-Type', $labResult->report_mime ?? 'application/pdf')
            ->header('Content-Disposition', 'inline; filename="' . $labResult->report_file . '"');
    }
}