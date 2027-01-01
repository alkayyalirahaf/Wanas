<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OnlineSession extends Model
{
    protected $fillable = ['bookingId', 'provider', 'providerCallId', 'status', 'startedAt', 'endedAt'];

    protected function casts(): array
    {
        return ['startedAt' => 'datetime', 'endedAt' => 'datetime'];
    }

    public function booking()
    {
        return $this->belongsTo(Booking::class, 'bookingId');
    }
}
