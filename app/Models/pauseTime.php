<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class pauseTime extends Model
{
    use HasFactory;

    protected $appends = ['type'];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'recurring_end_date' => 'date:Y-m-d',
    ];

    protected $fillable = [
        'date',
        'name',
        'start_time',
        'end_time',
        'duration',
        'user_id',
        'recurring_type', // daily, weekly, etc.
        'recurring_day',  // day of the week for weekly recurrence
        'recurring_end_date' // optional end date for recurrence
    ];

    protected function type(): Attribute
    {
        return Attribute::get(fn () => 'pause');
    }
}
