<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class BookingController extends Controller
{
    public function index(Request $request)
    {
        // Validate filters
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:Confirmed,Canceled,Completed'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        // Get the logged-in specialist's profile
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.',
            ], 404);
        }

        // Get bookings belonging to this specialist
        $query = $specialist->bookings()
            ->with([
                'user:id,name,email',
                'slot:id,startTime,endTime',
            ]);

        // Search by booking ID, member name, or email
        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                if (is_numeric($search)) {
                    $query->where('id', $search);
                }

                $query->orWhereHas('user', function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            });
        }

        // Filter by booking status
        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        // Apply pagination
        $perPage = $filters['per_page'] ?? 10;

        $bookings = $query->latest()
            ->paginate($perPage)
            ->appends($request->query());

        return response()->json([
            'status' => 'success',
            'data' => $bookings,
        ], 200);
    }

    public function show(Request $request, $id)
    {
        // Get the logged-in specialist's profile
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        // Find the booking that belongs to this specialist
        $booking = $specialist->bookings()
            ->with([
                'user:id,name,email',
                'slot:id,startTime,endTime',
                'payments:id,bookingId,amount,status'
            ])
            ->find($id);

        if (!$booking) {
            return response()->json([
                'message' => 'Booking not found.'
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $booking
        ], 200);
    }



    public function cancel(Request $request, $id)
    {
        // Validate cancellation reason
        $validated = $request->validate([
            'cancellationReason' => ['nullable', 'string', 'max:1000'],
        ]);

        // Get the logged-in specialist's profile
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        return DB::transaction(function () use ($specialist, $id, $validated) {

            // Find the booking belonging to this specialist
            $booking = $specialist->bookings()
                ->with('slot')
                ->lockForUpdate()
                ->find($id);

            if (!$booking) {
                return response()->json([
                    'message' => 'Booking not found.'
                ], 404);
            }

            // Check if booking can be canceled
            if ($booking->status !== 'Confirmed') {
                return response()->json([
                    'message' => 'Only confirmed bookings can be canceled.'
                ], 422);
            }

            // Check the 24-hour cancellation policy
            if (now()->greaterThan($booking->startsAt->copy()->subHours(24))) {
                return response()->json([
                    'message' => 'Bookings can only be canceled at least 24 hours before the appointment.'
                ], 422);
            }

            // Update booking cancellation details
            $booking->update([
                'status' => 'Canceled',
                'canceledBy' => 'Specialist',
                'cancellationReason' => $validated['cancellationReason'] ?? null,
                'canceledAt' => now(),
            ]);

            // Make the slot available again
            $booking->slot->update([
                'isBooked' => false,
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'Booking canceled successfully.',
                'data' => $booking,
            ], 200);
        });
    }

}
