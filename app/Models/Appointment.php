<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    protected $table = 'appointments';
    protected $primaryKey = 'appointment_id';

    protected $fillable = ['patient_id', 'doctor_id', 'slot_start', 'status'];

    protected function casts(): array
    {
        return [
            // Send the slot in hospital time (no Z suffix), so the portal shows the time that was booked.
            'slot_start' => 'datetime:Y-m-d H:i:s',
        ];
    }
}