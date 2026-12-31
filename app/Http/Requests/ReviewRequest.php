<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
            'id' => ['prohibited'],
            'userId' => ['prohibited'],
            'user_id' => ['prohibited'],
            'reviewable_type' => ['prohibited'],
            'reviewable_id' => ['prohibited'],
            'bookingId' => ['prohibited'],
            'booking_id' => ['prohibited'],
            'isHidden' => ['prohibited'],
            'moderatedBy' => ['prohibited'],
            'moderationReason' => ['prohibited'],
            'moderatedAt' => ['prohibited'],
            'deleted_at' => ['prohibited'],
        ];
    }
}
