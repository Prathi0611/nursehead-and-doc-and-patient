<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Admission extends Model
{
    protected $primaryKey = 'admission_id';
    protected $fillable = [
        'patient_id',
        'bed_id',
        'admitted_by',
        'admitted_at',
        'discharged_at',
        'discharge_summary',
    ];
}
