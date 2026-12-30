<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminBillingController extends Controller
{
    /** Per-patient billing summary, or the invoices for one patient when patient_id is given. */
    public function report(Request $request): JsonResponse
    {
        if ($request->filled('patient_id')) {
            return response()->json(['invoices' => $this->invoicesFor((int) $request->query('patient_id'))]);
        }

        $search = trim((string) $request->query('search', ''));

        $patients = DB::table('patients')
            ->when($search !== '', fn ($q) => $q->where('full_name', 'like', '%' . $search . '%'))
            ->orderBy('full_name')
            ->get(['patient_id', 'full_name']);

        $invoices = DB::table('invoices')
            ->whereIn('patient_id', $patients->pluck('patient_id'))
            ->get();

        $items = DB::table('invoice_items')
            ->whereIn('invoice_id', $invoices->pluck('invoice_id'))
            ->get()
            ->groupBy('invoice_id');

        $rows = $patients->map(function ($patient) use ($invoices, $items) {
            $summary = ['bed' => 0.0, 'medical' => 0.0, 'paid' => 0.0, 'outstanding' => 0.0];

            foreach ($invoices->where('patient_id', $patient->patient_id) as $invoice) {
                foreach ($items->get($invoice->invoice_id, collect()) as $item) {
                    $key = stripos($item->description, 'bed') !== false ? 'bed' : 'medical';
                    $summary[$key] += (float) $item->line_total;
                }

                $total = (float) $invoice->total_amount;
                if ($invoice->status === 'PAID') {
                    $summary['paid'] += $total;
                } else {
                    $summary['outstanding'] += $total;
                }
            }

            return [
                'patient_id' => $patient->patient_id,
                'full_name' => $patient->full_name,
                ...$summary,
            ];
        })->values();

        return response()->json(['patients' => $rows]);
    }

    private function invoicesFor(int $patientId): array
    {
        $invoices = DB::table('invoices')
            ->where('patient_id', $patientId)
            ->orderByDesc('invoice_id')
            ->get();

        $ids = $invoices->pluck('invoice_id');

        $items = DB::table('invoice_items')
            ->whereIn('invoice_id', $ids)
            ->get()
            ->groupBy('invoice_id');

        $payments = DB::table('payments')
            ->whereIn('invoice_id', $ids)
            ->orderBy('payment_id')
            ->get()
            ->groupBy('invoice_id');

        return $invoices->map(function ($invoice) use ($items, $payments) {
            return [
                'invoice_id' => $invoice->invoice_id,
                'receipt_no' => $invoice->receipt_no,
                'status' => $invoice->status,
                'total_amount' => (float) $invoice->total_amount,
                'paid_at' => $invoice->paid_at,
                'items' => $items->get($invoice->invoice_id, collect())->map(fn ($i) => [
                    'description' => $i->description,
                    'quantity' => (int) $i->quantity,
                    'unit_price' => (float) $i->unit_price,
                    'line_total' => (float) $i->line_total,
                ])->values(),
                'payments' => $payments->get($invoice->invoice_id, collect())->map(fn ($p) => [
                    'channel' => $p->channel,
                    'method' => $p->method,
                    'amount' => (float) $p->amount,
                    'paid_at' => $p->paid_at,
                ])->values(),
            ];
        })->values()->all();
    }
}