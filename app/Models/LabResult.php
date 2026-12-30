<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LabResult extends Model
{
    protected $table = 'lab_results';
    protected $primaryKey = 'lab_result_id';

    protected $fillable = ['lab_order_id', 'result', 'report_file', 'report_mime', 'report_content', 'reviewed_by'];

    // Keep the binary PDF out of API responses
    protected $hidden = ['report_content'];
}