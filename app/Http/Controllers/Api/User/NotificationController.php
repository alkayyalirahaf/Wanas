<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $notifications = $request->user()->inAppNotifications()
            ->select(['id', 'type', 'message', 'link', 'isRead', 'created_at', 'updated_at'])
            ->latest('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->only('per_page'));

        return response()->json(['status' => 'success', 'data' => $notifications]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        $count = $request->user()->inAppNotifications()->where('isRead', false)->count();

        return response()->json(['status' => 'success', 'data' => ['unreadCount' => $count]]);
    }

    public function read(Request $request, string $notification): JsonResponse
    {
        // Scope the lookup itself; another user's ID is indistinguishable from a missing ID.
        $record = $request->user()->inAppNotifications()->findOrFail($notification);

        if (!$record->isRead) {
            $record->update(['isRead' => true]);
        }

        return response()->json([
            'status' => 'success',
            'data' => $record->only(['id', 'type', 'message', 'link', 'isRead', 'created_at', 'updated_at']),
        ]);
    }

    public function readAll(Request $request): JsonResponse
    {
        $updated = $request->user()->inAppNotifications()->where('isRead', false)->update(['isRead' => true]);

        return response()->json(['status' => 'success', 'data' => ['updatedCount' => $updated]]);
    }
}
