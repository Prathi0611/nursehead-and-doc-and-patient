<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Patient extends Model
{
    protected $table = 'patients';
    protected $primaryKey = 'patient_id';

    protected $fillable = [
        'user_id', 'full_name', 'date_of_birth', 'gender', 'phone',
        'address', 'allergies', 'emergency_contact',
    ];
}