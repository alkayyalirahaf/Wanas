<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
class Booking extends Model
{
    use HasFactory;
    protected $table = 'bookings';
    protected $guarded = ['id'];
    protected function casts(): array
    {
        return ['startsAt' => 'datetime', 'endsAt' => 'datetime','canceledAt' => 'datetime' ,
         'amount' => 'decimal:2', 'platformCommission' => 'decimal:2', 'providerAmount' => 'decimal:2'];
    }
    public function user()
    {
        return $this->belongsTo(User::class, 'userId');
    }
    public function specialist()
    {
        return $this->belongsTo(Specialist::class, 'specialistId');
    }
    public function slot()
    {
        return $this->belongsTo(SpecialistSlot::class, 'slotId')->withTrashed();
    }
    public function payments()
    {
        return $this->hasMany(Payment::class, 'bookingId');
    }
    public function onlineSession()
    {
        return $this->hasOne(OnlineSession::class, 'bookingId');
    }

    public function review()
    {
        return $this->hasOne(Review::class, 'bookingId');
    }

    // Include past soft-deleted reviews separately from the current review.
    public function reviewHistory()
    {
        return $this->hasMany(Review::class, 'bookingId')->withTrashed();
    }
}
