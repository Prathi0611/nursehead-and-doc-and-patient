<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\ServicePrice;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReceptionBillingController extends Controller
{
    // GET /api/reception/invoices?status=UNPAID|PENDING_VERIFICATION|PAID
    public function index(Request $request): JsonResponse
    {
        $query = Invoice::with(['patient', 'items', 'payments'])->orderByDesc('invoice_id');

        if ($request->filled('status')) {
            $query->where('status', strtoupper((string) $request->input('status')));
        }

        return response()->json($query->get()->map->toBillArray()->values());
    }

    // POST /api/reception/invoices
    // Rates come from the price list, never from the request.
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'integer', 'exists:patients,patient_id'],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.service_price_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $ids = collect($data['items'])->pluck('service_price_id')->map(fn ($id) => (int) $id)->unique()->values()->all();

        $prices = ServicePrice::whereIn('service_price_id', $ids)
            ->where('is_active', true)
            ->get()
            ->keyBy('service_price_id');

        if ($prices->count() !== count($ids)) {
            throw ValidationException::withMessages([
                'items' => ['One of the services is not on the active price list.'],
            ]);
        }

        $invoice = DB::transaction(function () use ($data, $prices, $request) {
            $invoice = new Invoice();
            $invoice->patient_id = $data['patient_id'];
            $invoice->status = 'UNPAID';
            $invoice->total_amount = 0;
            $invoice->created_by = $request->user()->id;
            $invoice->save();

            $total = 0;

            foreach ($data['items'] as $line) {
                $price = $prices[(int) $line['service_price_id']];
                $quantity = (int) $line['quantity'];
                $lineTotal = round((float) $price->unit_price * $quantity, 2);

                $item = new InvoiceItem();
                $item->invoice_id = $invoice->invoice_id;
                $item->service_price_id = $price->service_price_id;
                $item->description = $price->name;
                $item->unit_price = $price->unit_price;
                $item->quantity = $quantity;
                $item->line_total = $lineTotal;
                $item->save();

                $total += $lineTotal;
            }

            $invoice->total_amount = round($total, 2);
            $invoice->save();

            return $invoice;
        });

        AuditLogger::record($request->user()->id, 'INVOICE_CREATED', 'invoice', $invoice->invoice_id);

        return response()->json($invoice->fresh(['patient', 'items', 'payments'])->toBillArray(), 201);
    }

    // POST /api/reception/invoices/{invoice}/cash
    public function payCash(Request $request, Invoice $invoice): JsonResponse
    {
        $data = $request->validate([
            'amount_tendered' => ['required', 'numeric', 'min:0', 'max:10000000'],
        ]);

        $due = round((float) $invoice->total_amount, 2);
        $tendered = round((float) $data['amount_tendered'], 2);

        if ($tendered < $due) {
            throw ValidationException::withMessages([
                'amount_tendered' => ['The cash received is less than the amount due.'],
            ]);
        }

        $change = round($tendered - $due, 2);

        $paid = DB::transaction(function () use ($invoice, $due, $tendered, $change, $request) {
            // Lock the row so the same bill can't be paid twice at once.
            $locked = Invoice::whereKey($invoice->invoice_id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'UNPAID') {
                throw ValidationException::withMessages([
                    'invoice' => ['Only an unpaid invoice can be paid.'],
                ]);
            }

            $now = now();

            $payment = new Payment();
            $payment->invoice_id = $locked->invoice_id;
            $payment->channel = 'CASH';
            $payment->method = 'Cash (Desk)';
            $payment->amount = $due;
            $payment->amount_tendered = $tendered;
            $payment->change_given = $change;
            $payment->recorded_by = $request->user()->id;
            $payment->paid_at = $now;
            $payment->save();

            $locked->status = 'PAID';
            $locked->paid_at = $now;
            $locked->receipt_no = $this->receiptNumber($locked);
            $locked->save();

            return $locked;
        });

        AuditLogger::record($request->user()->id, 'INVOICE_PAID_CASH', 'invoice', $paid->invoice_id);

        return response()->json($paid->fresh(['patient', 'items', 'payments'])->toBillArray());
    }

    // PATCH /api/reception/payments/{payment}/verify
    // Confirms an online payment the patient submitted with a UPI or UTR reference.
    public function verifyOnline(Request $request, Payment $payment): JsonResponse
    {
        $invoice = DB::transaction(function () use ($payment, $request) {
            $locked = Invoice::whereKey($payment->invoice_id)->lockForUpdate()->firstOrFail();
            $this->ensureWaitingForVerification($payment, $locked);

            $now = now();

            $payment->verified_by = $request->user()->id;
            $payment->verified_at = $now;
            $payment->paid_at = $now;
            $payment->save();

            $locked->status = 'PAID';
            $locked->paid_at = $now;
            $locked->receipt_no = $this->receiptNumber($locked);
            $locked->save();

            return $locked;
        });

        AuditLogger::record($request->user()->id, 'PAYMENT_VERIFIED', 'invoice', $invoice->invoice_id);

        return response()->json($invoice->fresh(['patient', 'items', 'payments'])->toBillArray());
    }

    // PATCH /api/reception/payments/{payment}/reject
    // The reference didn't match a real transfer. The bill goes back to UNPAID.
    public function rejectOnline(Request $request, Payment $payment): JsonResponse
    {
        $paymentId = $payment->payment_id;

        $invoice = DB::transaction(function () use ($payment) {
            $locked = Invoice::whereKey($payment->invoice_id)->lockForUpdate()->firstOrFail();
            $this->ensureWaitingForVerification($payment, $locked);

            $payment->delete();

            $locked->status = 'UNPAID';
            $locked->save();

            return $locked;
        });

        AuditLogger::record($request->user()->id, 'PAYMENT_REJECTED', 'payment', $paymentId);

        return response()->json($invoice->fresh(['patient', 'items', 'payments'])->toBillArray());
    }

    private function ensureWaitingForVerification(Payment $payment, Invoice $invoice): void
    {
        if ($payment->channel !== 'ONLINE' || $payment->verified_at !== null || $invoice->status !== 'PENDING_VERIFICATION') {
            throw ValidationException::withMessages([
                'payment' => ['This payment is not waiting for verification.'],
            ]);
        }
    }

    private function receiptNumber(Invoice $invoice): string
    {
        return 'RC-' . now()->format('Ymd') . '-' . str_pad((string) $invoice->invoice_id, 5, '0', STR_PAD_LEFT);
    }
}