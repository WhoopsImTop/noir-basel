<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    use HasFactory;

    protected $appends = ['type'];

    protected $fillable = [
        'user_id',
        'date',
        'time',
        'edited_duration',
        'cancellation_key',
        'rescheduling_key',
        'locale',
        'amount',
        'voucher_id',
        'discount_amount',
        'sms_sent',
        'sms_timestamp',
    ];

    protected $casts = [
        'time' => 'datetime:H:i',
        'date' => 'date:Y-m-d',
        'isPayed' => 'boolean',
    ];

    protected function type(): Attribute
    {
        return Attribute::get(fn () => 'appointment');
    }

    protected $guarded = [];

    public function customer()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function services()
    {
        return $this->belongsToMany(Service::class, 'appointment_service');
    }

    public function voucher()
    {
        return $this->belongsTo(Voucher::class);
    }

    public function getDurationAttribute()
    {
        return $this->edited_duration ?: $this->service->step;
    }
}
