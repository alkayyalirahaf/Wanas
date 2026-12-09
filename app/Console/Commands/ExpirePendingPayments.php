<?php

namespace App\Console\Commands;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\SpecialistSlot;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Stripe\PaymentIntent;

class ExpirePendingPayments extends Command
{
    protected $signature = 'payments:expire';

    protected $description = 'Expire unpaid bookings after the payment deadline';

    public function handle(): int
    {
        \Stripe\Stripe::setApiKey(config('services.stripe.secret'));

        Payment::where('status', 'pending')
            ->whereNotNull('expiresAt')
            ->where('expiresAt', '<=', now())
            ->chunkById(100, function ($payments) {
                foreach ($payments as $payment) {
                    $this->expirePayment($payment);
                }
            });

        return self::SUCCESS;
    }

    private function expirePayment(Payment $payment): void
    {
        if (!$payment->stripePaymentIntentId) {
            Log::warning('Payment has no Stripe PaymentIntent ID.', [
                'payment_id' => $payment->id,
            ]);

            return;
        }

        try {
            $intent = PaymentIntent::retrieve(
                $payment->stripePaymentIntentId
            );

            // Payment was already completed successfully.
            if ($intent->status === 'succeeded') {
                $this->markPaymentSucceeded($payment);
                return;
            }

            // Payment was already canceled on Stripe.
            if ($intent->status === 'canceled') {
                $this->markPaymentCanceled($payment);
                return;
            }

            // Only attempt cancellation for supported statuses.
            $cancelableStatuses = [
                'requires_payment_method',
                'requires_confirmation',
                'requires_action',
                'requires_capture',
            ];

            if (!in_array($intent->status, $cancelableStatuses, true)) {
                Log::info('PaymentIntent is not ready to be canceled.', [
                    'payment_id' => $payment->id,
                    'payment_intent_id' => $intent->id,
                    'stripe_status' => $intent->status,
                ]);

                return;
            }

            $intent = $intent->cancel();

            if ($intent->status === 'canceled') {
                $this->markPaymentCanceled($payment);
            }

        } catch (\Throwable $exception) {
            Log::error('Failed to expire pending payment.', [
                'payment_id' => $payment->id,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    private function markPaymentSucceeded(Payment $payment): void
    {
        DB::transaction(function () use ($payment) {
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment || $lockedPayment->status !== 'pending') {
                return;
            }

            $lockedPayment->update([
                'status' => 'succeeded',
            ]);
        });
    }

    private function markPaymentCanceled(Payment $payment): void
    {
        DB::transaction(function () use ($payment) {
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment || $lockedPayment->status !== 'pending') {
                return;
            }

            $booking = Booking::whereKey($lockedPayment->bookingId)
                ->lockForUpdate()
                ->first();

            $lockedPayment->update([
                'status' => 'failed',
            ]);

            if (!$booking || $booking->status !== 'Confirmed') {
                return;
            }

            $booking->update([
                'status' => 'Canceled',
                'canceledAt' => now(),
                'cancellationReason' => 'Payment deadline expired.',
            ]);

            $slot = SpecialistSlot::withTrashed()
                ->whereKey($booking->slotId)
                ->lockForUpdate()
                ->first();

            if ($slot) {
                $anotherConfirmedBooking = Booking::where('slotId', $slot->id)
                    ->where('status', 'Confirmed')
                    ->exists();

                if (!$anotherConfirmedBooking) {
                    $slot->update([
                        'isBooked' => false,
                    ]);
                }
            }
        });
    }
}


