<?php

namespace App\Http\Controllers;

use App\Models\Bed;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdmissionController extends Controller
{
    // Admit a patient to a free bed and start the stay
    public function allocate(Request $request, Bed $bed)
    {
        $data = $request->validate([
            'patient_id' => 'required|integer|exists:patients,patient_id',
        ]);

        // admitted_by must be a staff_id, so look up the signed-in user's staff record
        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');
        if (!$staffId) {
            return response()->json(['message' => 'Only staff members can allocate beds.'], 422);
        }

        return DB::transaction(function () use ($bed, $data, $staffId) {
            $locked = DB::table('beds')->where('bed_id', $bed->bed_id)->lockForUpdate()->first();
            if (!$locked || $locked->status !== 'FREE') {
                return response()->json(['message' => 'This bed is not free.'], 422);
            }

            $admissionId = DB::table('admissions')->insertGetId([
                'patient_id' => $data['patient_id'],
                'bed_id' => $bed->bed_id,
                'admitted_by' => $staffId,
                'admitted_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('beds')->where('bed_id', $bed->bed_id)->update([
                'status' => 'OCCUPIED',
                'updated_at' => now(),
            ]);

            return response()->json(['admission_id' => $admissionId, 'bed_id' => $bed->bed_id], 201);
        });
    }

    // Discharge the patient, bill the stay on the server, and send the bed to cleaning
    public function discharge(Request $request, Bed $bed)
    {
        return DB::transaction(function () use ($bed, $request) {
            $locked = DB::table('beds')->where('bed_id', $bed->bed_id)->lockForUpdate()->first();
            if (!$locked || $locked->status !== 'OCCUPIED') {
                return response()->json(['message' => 'This bed has no patient to discharge.'], 422);
            }

            $admission = DB::table('admissions')
                ->where('bed_id', $bed->bed_id)
                ->whereNull('discharged_at')
                ->lockForUpdate()
                ->first();
            if (!$admission) {
                return response()->json(['message' => 'No open admission found for this bed.'], 422);
            }

            $now = now();
            $days = max(1, (int) ceil(Carbon::parse($admission->admitted_at)->diffInHours($now) / 24));
            $rate = (float) $locked->daily_rate;
            $amount = round($days * $rate, 2);

            $invoice = Invoice::create([
                'patient_id' => $admission->patient_id,
                'admission_id' => $admission->admission_id,
                'total_amount' => $amount,
                'status' => 'UNPAID',
                'created_by' => $request->user()->id,
            ]);

            InvoiceItem::create([
                'invoice_id' => $invoice->invoice_id,
                'service_price_id' => null,
                'description' => "Bed {$locked->bed_number} ({$days} " . ($days > 1 ? 'days' : 'day') . ')',
                'unit_price' => $rate,
                'quantity' => $days,
                'line_total' => $amount,
            ]);

            DB::table('admissions')->where('admission_id', $admission->admission_id)->update([
                'discharged_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('beds')->where('bed_id', $bed->bed_id)->update([
                'status' => 'CLEANING',
                'updated_at' => $now,
            ]);

            return response()->json([
                'invoice_id' => $invoice->invoice_id,
                'days' => $days,
                'amount' => $amount,
            ]);
        });
    }

    // The signed-in patient's own stays, newest first, with the bill for each
    public function myStays(Request $request)
    {
        $patientId = DB::table('patients')->where('user_id', $request->user()->id)->value('patient_id');
        if (!$patientId) {
            return response()->json([]);
        }

        $rows = DB::table('admissions')
            ->join('beds', 'beds.bed_id', '=', 'admissions.bed_id')
            ->join('wards', 'wards.ward_id', '=', 'beds.ward_id')
            ->leftJoin('invoices', 'invoices.admission_id', '=', 'admissions.admission_id')
            ->where('admissions.patient_id', $patientId)
            ->orderByDesc('admissions.admitted_at')
            ->select([
                'admissions.admission_id',
                'admissions.admitted_at',
                'admissions.discharged_at',
                'beds.bed_number',
                'beds.daily_rate',
                'wards.name as ward',
                'invoices.invoice_id',
                'invoices.total_amount',
                'invoices.status as invoice_status',
            ])
            ->get();

        return response()->json($rows);
    }
}