<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
class Specialist extends Model
{
    use HasFactory;
    protected $table = 'specialists';
    protected $fillable = ['userId', 'specialty', 'bio', 'price', 'status','city','address', 'supportsClinic', 'supportsOnline'];
    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'supportsClinic' => 'boolean', 'supportsOnline' => 'boolean'];
    }
    public function user()
    {
        return $this->belongsTo(User::class, 'userId');
    }
    public function slots()
    {
        return $this->hasMany(SpecialistSlot::class, 'specialistId');
    }
    public function bookings()
    {
        return $this->hasMany(Booking::class, 'specialistId');
    }

    public function reviews()
    {
        return $this->morphMany(Review::class, 'reviewable');
    }
}
