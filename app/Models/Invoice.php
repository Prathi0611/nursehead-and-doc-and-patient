<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    protected $table = 'invoices';

    protected $primaryKey = 'invoice_id';

    protected $fillable = [
        'patient_id',
        'admission_id',
        'total_amount',
        'status',
        'created_by',
        'paid_at',
        'receipt_no',
    ];

    protected $casts = [
        'total_amount' => 'decimal:2',
        'paid_at' => 'datetime',
    ];

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class, 'patient_id', 'patient_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class, 'invoice_id', 'invoice_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'invoice_id', 'invoice_id');
    }

    /** The shape the frontend reads for a bill. Load patient, items and payments first. */
    public function toBillArray(): array
    {
        return [
            'invoice_id' => $this->invoice_id,
            'receipt_no' => $this->receipt_no,
            'patient_id' => $this->patient_id,
            'patient_name' => $this->patient?->full_name,
            'status' => $this->status,
            'total_amount' => (float) $this->total_amount,
            'created_at' => optional($this->created_at)->toDateTimeString(),
            'paid_at' => optional($this->paid_at)->toDateTimeString(),
            'items' => $this->items->map(fn (InvoiceItem $i) => [
                'description' => $i->description,
                'unit_price' => (float) $i->unit_price,
                'quantity' => (int) $i->quantity,
                'line_total' => (float) $i->line_total,
            ])->values()->all(),
            'payments' => $this->payments->map(fn (Payment $p) => [
                'payment_id' => $p->payment_id,
                'channel' => $p->channel,
                'method' => $p->method,
                'amount' => (float) $p->amount,
                'amount_tendered' => $p->amount_tendered !== null ? (float) $p->amount_tendered : null,
                'change_given' => $p->change_given !== null ? (float) $p->change_given : null,
                'reference' => $p->reference,
                'paid_at' => optional($p->paid_at)->toDateTimeString(),
                'verified_at' => optional($p->verified_at)->toDateTimeString(),
            ])->values()->all(),
        ];
    }
}