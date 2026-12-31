<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
class Review extends Model
{
    use HasFactory;
    use SoftDeletes;

    protected $table = 'reviews';
    protected $guarded = ['id', 'active_specialist_booking', 'active_group_marker'];
    protected $hidden = ['active_specialist_booking', 'active_group_marker'];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
            'isHidden' => 'boolean',
            'moderatedAt' => 'datetime',
        ];
    }

    public function booking()
    {
        return $this->belongsTo(Booking::class, 'bookingId');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'userId')->withTrashed();
    }

    public function reviewable()
    {
        return $this->morphTo();
    }

    public function reports()
    {
        return $this->morphMany(Report::class, 'target', 'targetType', 'targetId');
    }

    public function moderatedByAdmin()
    {
        return $this->belongsTo(User::class, 'moderatedBy')->withTrashed();
    }

    public function scopeVisible(Builder $query): Builder
    {
        return $query->where($this->qualifyColumn('isHidden'), false)
            ->whereNull($this->getQualifiedDeletedAtColumn());
    }
}
