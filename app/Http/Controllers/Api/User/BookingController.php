<?php

namespace App\Http\Controllers\Api\User;
use Stripe\PaymentIntent;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\SpecialistSlot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Payment;


class BookingController extends Controller
{


    public function store(Request $request)
    {
        $validated = $request->validate([
            'slot_id' => ['required', 'integer'],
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

            $specialist = $slot->specialist;

            if (!$specialist || $specialist->status !== 'active') {
                abort(422, 'This specialist is not available.');
            }

            $booking = Booking::create([
                'userId' => $request->user()->id,
                'specialistId' => $slot->specialistId,
                'slotId' => $slot->id,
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
}

