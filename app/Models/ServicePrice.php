<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServicePrice extends Model
{
    protected $table = 'service_prices';

    protected $primaryKey = 'service_price_id';

    protected $fillable = [
        'name',
        'category',
        'department_id',
        'unit_price',
        'is_active',
        'updated_by',
    ];

    protected $casts = [
        'unit_price' => 'decimal:2',
        'is_active' => 'boolean',
    ];
}