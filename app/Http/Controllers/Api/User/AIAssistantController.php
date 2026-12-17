<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Models\AiSession;
use App\Models\AiMessage;
use Illuminate\Http\Request;
use Illuminate\Http\Client\ConnectionException;
use App\Services\GeminiService;
use App\Services\AIRecommendationService;
use Illuminate\Support\Facades\Log;

class AIAssistantController extends Controller
{
    public function index(Request $request)
    {
        $sessions = AiSession::query()
            ->where('userId', $request->user()->id)
            ->select(['id', 'title', 'created_at', 'updated_at'])
            ->addSelect([
                'preview' => AiMessage::query()
                    ->select('content')
                    ->whereColumn('sessionId', 'ai_sessions.id')
                    ->where('role', 'user')
                    ->orderBy('id')
                    ->limit(1),
            ])
            ->orderByDesc('updated_at')
            ->paginate(20);

        return response()->json($sessions);
    }

    public function show(Request $request, int $sessionId)
    {
        $session = $request->user()->aiSessions()
            ->whereKey($sessionId)
            ->first(['id', 'title', 'created_at', 'updated_at']);

        if (!$session) {
            return response()->json(['message' => 'Conversation not found.'], 404);
        }

        return response()->json([
            'session' => $session,
            'messages' => $session->messages()->get(['id', 'role', 'content', 'created_at']),
        ]);
    }

    public function send(
        Request $request,
        GeminiService $geminiService,
        AIRecommendationService $recommendationService
    ) {
        // Validate the incoming request.
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:5000'],
            'sessionId' => ['nullable', 'integer', 'exists:ai_sessions,id'],
        ]);

        $user = $request->user();

        // Find the existing conversation and verify its ownership.
        $session = null;

        if (isset($validated['sessionId'])) {
            $session = AiSession::where('id', $validated['sessionId'])
                ->where('userId', $user->id)
                ->first();

            if (!$session) {
                return response()->json([
                    'message' => 'Conversation not found.',
                ], 404);
            }
        }

        // Prepare the previous conversation history.
        $conversationHistory = [];

        if ($session) {
            $conversationHistory = $session->messages()
                ->get()
                ->map(function ($message) {
                    return [
                        'role' => $message->role === 'assistant' ? 'model' : 'user',
                        'parts' => [
                            ['text' => $message->content],
                        ],
                    ];
                })
                ->values()
                ->toArray();
        }

        // Add the current message to the conversation sent to Gemini.
        $conversationHistory[] = [
            'role' => 'user',
            'parts' => [
                ['text' => $validated['message']],
            ],
        ];

        // Instructions for understanding the user's request.
        $systemInstruction = [
            'parts' => [
                [
                    'text' => '
                        You are the request understanding component of Wanas,
                        a mental health and peer-support platform.

                        Your task is to understand the user message and extract
                        the information needed to search the platform database.

                        Understand informal Jordanian Arabic and other languages.

                        Classify the request as one of:
                        - group: The user is looking for a support group.
                        - specialist: The user is looking for a specialist.
                        - event: The user is looking for an event.
                        - general: The user is asking a general question or needs help
                          that does not require searching for a platform listing.

                        Extract only information clearly stated or reasonably
                        understood from the conversation.

                        Important rules:
                        - Do not invent topics, specialties, prices, or locations.
                        - Use null when information is not provided.
                        - Do not recommend or invent any Wanas groups, specialists,
                          events, prices, or availability.
                        - Do not diagnose medical or mental health conditions.
                        - Do not prescribe medication or treatment.
                    ',
                ],
            ],
        ];

        // Define the expected JSON response structure.
        $responseSchema = [
            'type' => 'OBJECT',
            'properties' => [
                'requestType' => [
                    'type' => 'STRING',
                    'enum' => [
                        'group',
                        'specialist',
                        'event',
                        'general',
                    ],
                ],
                'topic' => [
                    'type' => 'STRING',
                    'nullable' => true,
                ],
                'specialty' => [
                    'type' => 'STRING',
                    'nullable' => true,
                ],
                'maxPrice' => [
                    'type' => 'NUMBER',
                    'nullable' => true,
                ],
                'location' => [
                    'type' => 'STRING',
                    'nullable' => true,
                ],
            ],
            'required' => [
                'requestType',
                'topic',
                'specialty',
                'maxPrice',
                'location',
            ],
        ];

        // Ask Gemini to understand the user's request.
        try {
            $geminiResponse = $geminiService->generateContent(
                $systemInstruction,
                $conversationHistory,
                $responseSchema
            );
        } catch (ConnectionException $exception) {
            return response()->json([
                'message' => 'Could not connect to the AI service. Please try again.',
            ], 503);
        } catch (\RuntimeException $exception) {
            return response()->json([
                'message' => 'AI service is not configured.',
            ], 503);
        }

        // Handle unsuccessful API responses.
        if ($geminiResponse->failed()) {
            Log::error('Gemini API request failed', [
                'status' => $geminiResponse->status(),
                'response' => $geminiResponse->json(),
            ]);

            return response()->json([
                'message' => 'AI service is currently unavailable.',
            ], 502);
        }

        $responseData = $geminiResponse->json();

        // Check whether Gemini returned a complete response.
        if (data_get($responseData, 'candidates.0.finishReason') !== 'STOP') {
            return response()->json([
                'message' => 'AI could not complete the request. Please try again.',
            ], 502);
        }

        $generatedText = data_get(
            $responseData,
            'candidates.0.content.parts.0.text'
        );

        if (!is_string($generatedText)) {
            return response()->json([
                'message' => 'Could not process AI response.',
            ], 502);
        }

        // Convert Gemini's JSON response into a PHP array.
        $intent = json_decode($generatedText, true);

        if (
            !is_array($intent) ||
            json_last_error() !== JSON_ERROR_NONE ||
            !isset($intent['requestType']) ||
            !in_array($intent['requestType'], ['group', 'specialist', 'event', 'general'], true)
        ) {
            return response()->json([
                'message' => 'Could not process AI response.',
            ], 502);
        }

        // Search the database using the extracted intent.
        $recommendations = $recommendationService->recommend($intent);

        // Prepare the actual database results for Gemini.
        $finalContext = [
            'requestType' => $intent['requestType'],
            'databaseResults' => $recommendations->toArray(),
        ];

        // Instructions for generating the final assistant reply.
        $finalSystemInstruction = [
            'parts' => [
                [
                    'text' => '
                        You are Wanas AI Assistant, a friendly assistant
                        for a mental health and peer-support platform.

                        Reply naturally in the same language used by the user.
                        Understand informal Jordanian Arabic.

                        Important rules:
                        - Use only the database results provided to you
                          when recommending Wanas groups, specialists, or events.
                        - Never invent specialists, groups, events, prices,
                          locations, or available appointments.
                        - If the request type is group, specialist, or event
                          and no database results are provided, politely tell
                          the user that no matching results were found.
                        - If results are available, summarize the most relevant
                          information clearly.
                        - For specialists, mention their name, specialty,
                          price, city, address, and available appointments
                          when this information exists.
                       - If the request type is general, answer the user
                         question naturally without claiming that no listings
                          were found.
                        - Do not diagnose medical or mental health conditions.
                        - Do not prescribe medication or treatment.
                        - Keep the reply friendly and concise.
                    ',
                ],
            ],
        ];

        // Add the actual database results to the conversation.
        $finalConversationHistory = $conversationHistory;

        $finalConversationHistory[] = [
            'role' => 'user',
            'parts' => [
                [
                    'text' => 'Use this context to answer the original user message. These are the actual results retrieved from the Wanas database. Do not invent any information: '
                        . json_encode(
                            $finalContext,
                            JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT
                        ),
                ],
            ],
        ];

        // Define the expected final reply structure.
        $finalResponseSchema = [
            'type' => 'OBJECT',
            'properties' => [
                'reply' => [
                    'type' => 'STRING',
                ],
            ],
            'required' => ['reply'],
        ];

        // Ask Gemini to generate the final response.
        try {
            $finalGeminiResponse = $geminiService->generateContent(
                $finalSystemInstruction,
                $finalConversationHistory,
                $finalResponseSchema
            );
        } catch (ConnectionException $exception) {
            return response()->json([
                'message' => 'Could not connect to the AI service. Please try again.',
            ], 503);
        } catch (\RuntimeException $exception) {
            return response()->json([
                'message' => 'AI service is not configured.',
            ], 503);
        }

        // Handle unsuccessful final response.
        if ($finalGeminiResponse->failed()) {
            Log::error('Gemini final response failed', [
                'status' => $finalGeminiResponse->status(),
                'response' => $finalGeminiResponse->json(),
            ]);

            return response()->json([
                'message' => 'AI service is currently unavailable.',
            ], 502);
        }

        $finalResponseData = $finalGeminiResponse->json();

        if (data_get($finalResponseData, 'candidates.0.finishReason') !== 'STOP') {
            return response()->json([
                'message' => 'AI could not complete the response. Please try again.',
            ], 502);
        }

        $finalGeneratedText = data_get(
            $finalResponseData,
            'candidates.0.content.parts.0.text'
        );

        // Convert Gemini's final JSON response into a PHP array.
        $finalAnswer = is_string($finalGeneratedText)
            ? json_decode($finalGeneratedText, true)
            : null;

        if (
            !is_array($finalAnswer) ||
            !isset($finalAnswer['reply']) ||
            !is_string($finalAnswer['reply']) ||
            trim($finalAnswer['reply']) === ''
        ) {
            return response()->json([
                'message' => 'Could not process AI response.',
            ], 502);
        }

        // Create a new conversation after both Gemini requests succeed.
        if (!$session) {
            $session = AiSession::create([
                'userId' => $user->id,
                'title' => mb_substr($validated['message'], 0, 60),
            ]);
        }

        // Save the user's message once.
        $session->messages()->create([
            'role' => 'user',
            'content' => $validated['message'],
        ]);

        // Save the assistant's final reply once.
        $session->messages()->create([
            'role' => 'assistant',
            'content' => $finalAnswer['reply'],
        ]);

        $session->touch();

        return response()->json([
            'sessionId' => $session->id,
            'reply' => $finalAnswer['reply'],
            'intent' => $intent,
            'recommendations' => $recommendations,
        ]);
    }
}
