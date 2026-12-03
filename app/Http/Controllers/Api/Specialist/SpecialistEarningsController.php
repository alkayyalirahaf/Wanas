<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Payment;

class SpecialistEarningsController extends Controller
{
    public function summary(Request $request)
    {
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        // Get successful payments for this specialist
        $successfulPayments = Payment::where('status', 'succeeded')
            ->whereHas('booking', function ($query) use ($specialist) {
                $query->where('specialistId', $specialist->id);
            });

        // Total money collected from members
        $totalCollected = (clone $successfulPayments)->sum('amount');

        // Get bookings that have successful payments
        $paidBookings = $specialist->bookings()
            ->whereHas('payments', function ($query) {
                $query->where('status', 'succeeded');
            });

        // Specialist's net earnings after platform commission
        $totalEarnings = (clone $paidBookings)->sum('providerAmount');

        // Total platform commission
        $totalCommission = (clone $paidBookings)->sum('platformCommission');

        return response()->json([
            'status' => 'success',
            'data' => [
                'totalCollected' => $totalCollected,
                'totalEarnings' => $totalEarnings,
                'totalCommission' => $totalCommission,
                'paidBookingsCount' => (clone $paidBookings)->count(),
            ]
        ], 200);
    }

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:pending,succeeded,failed,refunded'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        $query = Payment::whereHas('booking', function ($query) use ($specialist) {
            $query->where('specialistId', $specialist->id);
        })->with([
                    'booking.user:id,name,email',
                ]);

        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                if (is_numeric($search)) {
                    $query->orWhere('bookingId', $search);
                }

                $query->orWhereHas('booking.user', function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        $perPage = $filters['per_page'] ?? 10;

        $payments = $query->latest()
            ->paginate($perPage)
            ->appends($request->query());

        return response()->json([
            'status' => 'success',
            'data' => $payments,
        ], 200);
    }
}
