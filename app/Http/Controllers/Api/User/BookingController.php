<?php

namespace App\Http\Controllers\Api\User;
use Stripe\PaymentIntent;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Specialist;
use Illuminate\Validation\ValidationException;
use App\Models\SpecialistSlot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Payment;
use App\Services\StripeRefundService;
use App\Services\ReviewEligibilityService;
use App\Services\OnlineMeetingService;
use Illuminate\Support\Facades\Log;
class BookingController extends Controller
{

    public function index(Request $request, ReviewEligibilityService $eligibility, OnlineMeetingService $meetings)
    {
        $validated = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $bookings = $request->user()->bookings()
            ->with([
                'specialist:id,userId,specialty,bio,price,city,address',
                'specialist.user:id,name,profileImageUrl',
                'slot:id,startTime,endTime',
                'payments:id,bookingId,amount,status',
                'review:id,bookingId',
            ])
            ->latest()
            ->paginate($validated['per_page'] ?? 10)
            ->appends($request->query());

        $bookings->getCollection()->each(function (Booking $booking) use ($eligibility, $meetings, $request): void {
            $booking->setAttribute('meetingEligibility', $meetings->eligibility($request->user(), $booking));
            $booking->setAttribute('reviewEligibility', $eligibility->bookingEligibility($request->user(), $booking));
            // The relation is loaded only for the eligibility decision.
            $booking->unsetRelation('review');
        });

        return response()->json([
            'status' => 'success',
            'data' => $bookings,
        ], 200);
    }


    public function store(Request $request)
    {
        $validated = $request->validate([
            'slot_id' => ['required', 'integer'],
            'consultationMode' => ['sometimes', 'required', 'in:clinic,online'],
        ]);

        $result = DB::transaction(function () use ($request, $validated) {

            $slot = SpecialistSlot::whereKey($validated['slot_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($slot->isBooked) {
                abort(422, 'This slot is already booked.');
            }

            if ($slot->startTime->isPast()) {
                abort(422, 'This slot is in the past.');
            }

            $specialist = Specialist::whereKey($slot->specialistId)->lockForUpdate()->first();

            if (!$specialist || $specialist->status !== 'active') {
                abort(422, 'This specialist is not available.');
            }

            // Omitted mode preserves the legacy clinic booking contract.
            $mode = $validated['consultationMode'] ?? 'clinic';
            if (($mode === 'clinic' && !$specialist->supportsClinic)
                || ($mode === 'online' && !$specialist->supportsOnline)) {
                throw ValidationException::withMessages([
                    'consultationMode' => 'This specialist does not support the selected consultation mode.',
                ]);
            }

            $booking = Booking::create([
                'userId' => $request->user()->id,
                'specialistId' => $slot->specialistId,
                'slotId' => $slot->id,
                'consultationMode' => $mode,
                'startsAt' => $slot->startTime,
                'endsAt' => $slot->endTime,
                'amount' => $specialist->price,
                'status' => 'Confirmed',
            ]);

            $slot->update([
                'isBooked' => true,
            ]);


            $payment = Payment::create([
                'bookingId' => $booking->id,
                'amount' => $booking->amount,
                'status' => 'pending',
                'expiresAt' => now()->addMinutes(15),
            ]);

            return [
                'booking' => $booking,
                'payment' => $payment,
            ];





        });



        $booking = $result['booking'];
        $payment = $result['payment'];

        try {
            \Stripe\Stripe::setApiKey(
                config('services.stripe.secret')
            );

            // Stripe expects USD amounts in cents.
            $amountInCents = (int) round(
                (float) $payment->amount * 100
            );

            $intent = PaymentIntent::create([
                'amount' => $amountInCents,
                'currency' => config('services.stripe.currency'),
                'automatic_payment_methods' => [
                    'enabled' => true,
                ],
                'metadata' => [
                    'booking_id' => $booking->id,
                    'payment_id' => $payment->id,
                ],
            ], [
                'idempotency_key' => 'booking-payment-' . $payment->id,
            ]);

            $payment->update([
                'stripePaymentIntentId' => $intent->id,
            ]);

        } catch (\Throwable $exception) {

            // Release the slot if payment initialization fails.
            DB::transaction(function () use ($booking, $payment) {

                $payment->update([
                    'status' => 'failed',
                ]);

                $booking->update([
                    'status' => 'Canceled',
                    'canceledAt' => now(),
                    'cancellationReason' => 'Payment initialization failed.',
                ]);

                $booking->slot()->update([
                    'isBooked' => false,
                ]);
            });

            throw $exception;
        }

        return response()->json([
            'message' => 'Booking created. Complete your payment within 15 minutes.',
            'booking' => $booking,
            'payment' => $payment,
            'client_secret' => $intent->client_secret,
        ], 201);
    }

//
    public function cancel(Request $request, $id)
    {
        $validated = $request->validate([
            'cancellationReason' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = DB::transaction(function () use ($request, $id, $validated) {

            $booking = Booking::where('userId', $request->user()->id)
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

            if ($booking->startsAt->lessThanOrEqualTo(now()->addHours(24))) {
                return [
                    'error' => response()->json([
                        'message' => 'Bookings can only be canceled more than 24 hours before the session.',
                    ], 422),
                ];
            }

            $payment = Payment::where('bookingId', $booking->id)
                ->lockForUpdate()
                ->first();

            $booking->update([
                'status' => 'Canceled',
                'canceledBy' => 'Member',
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
                Log::error('Failed to cancel Stripe PaymentIntent after member cancellation.', [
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

