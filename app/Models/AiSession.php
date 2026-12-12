<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
class AiSession extends Model
{
    use HasFactory;
    protected $table = 'ai_sessions';
    protected $guarded = ['id'];

    public function user()
    {
        return $this->belongsTo(User::class, 'userId');
    }

    public function messages()
    {
        return $this->hasMany(AiMessage::class, 'sessionId')->orderBy('id');
    }
}
