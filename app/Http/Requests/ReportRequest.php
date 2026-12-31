<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            // Facilitators use the existing user morph alias, not a separate model.
            'targetType' => ['required', Rule::in(['user', 'group', 'review'])],
            'targetId' => ['required', 'integer', 'min:1', 'max:4294967295'],
            'category' => ['required', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:1000'],
            'id' => ['prohibited'],
            'reporterId' => ['prohibited'],
            'reporter_id' => ['prohibited'],
            'status' => ['prohibited'],
            'resolvedBy' => ['prohibited'],
            'resolvedAt' => ['prohibited'],
            'resolutionNote' => ['prohibited'],
            'open_report_marker' => ['prohibited'],
        ];
    }
}
