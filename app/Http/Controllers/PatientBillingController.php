<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PatientBillingController extends Controller
{
    // GET /api/my-bills
    public function index(Request $request): JsonResponse
    {
        $patientId = $this->patientIdFor($request);

        $invoices = Invoice::with(['patient', 'items', 'payments'])
            ->where('patient_id', $patientId)
            ->orderByDesc('invoice_id')
            ->get();

        return response()->json($invoices->map->toBillArray()->values());
    }

    // POST /api/my-bills/{invoice}/online-payment
    // The patient pays by UPI or bank transfer and submits the reference. The bill then waits for the desk to verify it.
    public function submitOnlinePayment(Request $request, Invoice $invoice): JsonResponse
    {
        $patientId = $this->patientIdFor($request);

        if ((int) $invoice->patient_id !== $patientId) {
            abort(403, 'This bill does not belong to you.');
        }

        $data = $request->validate([
            'method' => ['required', 'string', 'in:UPI Transfer,NetBanking / NEFT'],
            'reference' => ['required', 'string', 'max:80'],
        ]);

        if ($invoice->status !== 'UNPAID') {
            throw ValidationException::withMessages([
                'invoice' => ['This bill is not open for online payment.'],
            ]);
        }

        DB::transaction(function () use ($invoice, $data) {
            $payment = new Payment();
            $payment->invoice_id = $invoice->invoice_id;
            $payment->channel = 'ONLINE';
            $payment->method = $data['method'];
            $payment->amount = $invoice->total_amount;
            $payment->reference = $data['reference'];
            $payment->paid_at = null;
            $payment->save();

            $invoice->status = 'PENDING_VERIFICATION';
            $invoice->save();
        });

        return response()->json($invoice->fresh(['patient', 'items', 'payments'])->toBillArray());
    }

    private function patientIdFor(Request $request): int
    {
        $patientId = DB::table('patients')->where('user_id', $request->user()->id)->value('patient_id');

        if (! $patientId) {
            abort(403, 'No patient record is linked to this account.');
        }

        return (int) $patientId;
    }
}