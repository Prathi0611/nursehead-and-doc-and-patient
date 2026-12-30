<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Vitals extends Model
{
    protected $table = 'vitals';
    protected $primaryKey = 'vitals_id';
    protected $fillable = [
        'patient_id',
        'recorded_by',
        'recorded_at',
        'temperature',
        'blood_pressure',
        'pulse',
        'spo2',
        'weight',
    ];
}