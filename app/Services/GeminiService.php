<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class GeminiService
{
    public function generateContent(
        array $systemInstruction,
        array $conversationHistory,
        array $responseSchema
    ): \Illuminate\Http\Client\Response {

        $apiKey = config('services.gemini.api_key');
        $model = config('services.gemini.model');

        if (empty($apiKey) || empty($model)) {
            throw new \RuntimeException('Gemini service is not configured.');
        }

        return Http::withHeaders([
            'x-goog-api-key' => $apiKey,
        ])->timeout(30)->post(
            "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent",
            [
                'systemInstruction' => $systemInstruction,
                'contents' => $conversationHistory,
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'responseSchema' => $responseSchema,
                ],
            ]
        );
    }
}
