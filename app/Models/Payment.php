<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $table = 'payments';

    protected $primaryKey = 'payment_id';

    protected $fillable = [
        'invoice_id',
        'channel',
        'method',
        'amount',
        'amount_tendered',
        'change_given',
        'reference',
        'recorded_by',
        'paid_at',
        'verified_by',
        'verified_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'amount_tendered' => 'decimal:2',
        'change_given' => 'decimal:2',
        'paid_at' => 'datetime',
        'verified_at' => 'datetime',
    ];
}