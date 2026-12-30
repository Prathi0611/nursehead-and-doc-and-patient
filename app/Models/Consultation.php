<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consultation extends Model
{
    protected $table = 'consultations';
    protected $primaryKey = 'consultation_id';

    protected $fillable = [
        'doctor_id',
        'appointment_id',
        'admission_id',
        'notes',
        'diagnosis',
        'chief_complaints',
        'history',
        'past_medical_history',
        'examination',
        'lab_results',
        'results',
        'recommendations',
    ];
}
