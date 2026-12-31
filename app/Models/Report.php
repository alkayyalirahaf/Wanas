<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
class Report extends Model
{
    use HasFactory;
    protected $table = 'reports';
    protected $guarded = ['id', 'open_report_marker'];
    protected $hidden = ['open_report_marker'];

    protected function casts(): array
    {
        return ['resolvedAt' => 'datetime'];
    }

    public function resolvedByAdmin()
    {
        return $this->belongsTo(User::class, 'resolvedBy')->withTrashed();
    }

    public function reporter()
    {
        return $this->belongsTo(User::class, 'reporterId');
    }
    // targetType/targetId are polymorphic in shape but intentionally have no DB foreign key.
    public function target()
    {
        return $this->morphTo(__FUNCTION__, 'targetType', 'targetId')->withTrashed();
    }
}
