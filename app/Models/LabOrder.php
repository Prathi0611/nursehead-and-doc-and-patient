<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LabOrder extends Model
{
    protected $table = 'lab_orders';
    protected $primaryKey = 'lab_order_id';
    protected $fillable = [
        'consultation_id',
        'test_name',
        'sample_collected_by',
        'status',
    ];
}