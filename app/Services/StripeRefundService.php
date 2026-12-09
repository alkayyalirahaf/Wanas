<?php

namespace App\Services;

use App\Models\Payment;
use Illuminate\Support\Facades\Log;
use Stripe\Refund;
use Illuminate\Support\Facades\DB;

class StripeRefundService
{
    public function refund(Payment $payment): void
    {
        $payment->refresh();

        if (
            $payment->status !== 'succeeded' ||
            $payment->booking?->status !== 'Canceled' ||
            !$payment->stripePaymentIntentId ||
            $payment->stripeRefundId !== null
        ) {
            return;
        }

        try {
            \Stripe\Stripe::setApiKey(config('services.stripe.secret'));

            $refund = Refund::create(
                [
                    'payment_intent' => $payment->stripePaymentIntentId,
                ],
                [
                    'idempotency_key' => 'booking-refund-' . $payment->id,
                ]
            );

            DB::transaction(function () use ($payment, $refund) {

                $lockedPayment = Payment::whereKey($payment->id)
                    ->lockForUpdate()
                    ->first();

                if (!$lockedPayment) {
                    return;
                }

                // The webhook may have already saved the refund result.
                if ($lockedPayment->stripeRefundId !== null) {
                    return;
                }

                $lockedPayment->update([
                    'stripeRefundId' => $refund->id,
                    'refundStatus' => $refund->status,
                    'status' => $refund->status === 'succeeded'
                        ? 'refunded'
                        : 'succeeded',
                    'refundedAt' => $refund->status === 'succeeded'
                        ? now()
                        : null,
                ]);
            });

        } catch (\Throwable $exception) {
            Log::error('Stripe refund creation failed.', [
                'payment_id' => $payment->id,
                'payment_intent_id' => $payment->stripePaymentIntentId,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
