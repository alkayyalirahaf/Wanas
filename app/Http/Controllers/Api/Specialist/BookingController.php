<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Services\StripeRefundService;
use App\Services\OnlineMeetingService;
use Stripe\PaymentIntent;
use Illuminate\Support\Facades\Log;
use App\Models\Payment;
use App\Models\SpecialistSlot;
class BookingController extends Controller
{
    public function index(Request $request, OnlineMeetingService $meetings)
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

        $bookings->getCollection()->each(function ($booking) use ($request, $specialist, $meetings) {
            $booking->setRelation('specialist', $specialist);
            $booking->setAttribute('meetingEligibility', $meetings->eligibility($request->user(), $booking));
            $booking->unsetRelation('specialist');
        });

        return response()->json([
            'status' => 'success',
            'data' => $bookings,
        ], 200);
    }

    public function show(Request $request, $id, OnlineMeetingService $meetings)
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

        $booking->setRelation('specialist', $specialist);
        $booking->setAttribute('meetingEligibility', $meetings->eligibility($request->user(), $booking));
        $booking->unsetRelation('specialist');

        return response()->json([
            'status' => 'success',
            'data' => $booking
        ], 200);
    }


    public function cancel(Request $request, $id)
    {
        $validated = $request->validate([
            'cancellationReason' => ['nullable', 'string', 'max:1000'],
        ]);

        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.',
            ], 404);
        }

        $result = DB::transaction(function () use ($specialist, $id, $validated) {

            $booking = $specialist->bookings()
                ->lockForUpdate()
                ->find($id);

            if (!$booking) {
                return [
                    'error' => response()->json([
                        'message' => 'Booking not found.',
                    ], 404),
                ];
            }

            if ($booking->status !== 'Confirmed') {
                return [
                    'error' => response()->json([
                        'message' => 'Only confirmed bookings can be canceled.',
                    ], 422),
                ];
            }

            $payment = Payment::where('bookingId', $booking->id)
                ->lockForUpdate()
                ->first();

            $booking->update([
                'status' => 'Canceled',
                'canceledBy' => 'Specialist',
                'cancellationReason' => $validated['cancellationReason'] ?? null,
                'canceledAt' => now(),
            ]);

            $slot = SpecialistSlot::withTrashed()
                ->whereKey($booking->slotId)
                ->lockForUpdate()
                ->first();

            if ($slot) {
                $slot->update(['isBooked' => false]);
            }

            return [
                'booking' => $booking,
                'payment' => $payment,
            ];
        });

        if (isset($result['error'])) {
            return $result['error'];
        }

        $booking = $result['booking'];
        $payment = $result['payment'];

        app(OnlineMeetingService::class)->closeAfterCancellation($booking);

        if ($payment && $payment->status === 'succeeded') {
            app(StripeRefundService::class)->refund($payment);
        } elseif (
            $payment &&
            $payment->status === 'pending' &&
            $payment->stripePaymentIntentId
        ) {
            try {
                \Stripe\Stripe::setApiKey(config('services.stripe.secret'));

                PaymentIntent::retrieve($payment->stripePaymentIntentId)->cancel();

            } catch (\Throwable $exception) {
                Log::error('Failed to cancel Stripe PaymentIntent after specialist cancellation.', [
                    'booking_id' => $booking->id,
                    'payment_id' => $payment->id,
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Booking canceled successfully.',
            'data' => $booking->fresh(),
        ], 200);
    }

}