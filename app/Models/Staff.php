<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Staff extends Model
{
    protected $table = 'staff';
    protected $primaryKey = 'staff_id';

    protected $fillable = ['user_id', 'department_id', 'staff_type', 'specialization', 'is_head'];

    protected function casts(): array
    {
        return ['is_head' => 'boolean'];
    }
}
