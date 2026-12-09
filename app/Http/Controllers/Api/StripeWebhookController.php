<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\SpecialistSlot;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Stripe\Webhook;
use Stripe\Exception\SignatureVerificationException;
use App\Services\StripeRefundService;
class StripeWebhookController extends Controller
{
    public function handle(Request $request)
    {
        $payload = $request->getContent();
        $signature = $request->header('Stripe-Signature');
        $webhookSecret = config('services.stripe.webhook_secret');

        if (!$webhookSecret) {
            return response()->json([
                'message' => 'Webhook secret is not configured.',
            ], 500);
        }

        if (!$signature) {
            return response()->json([
                'message' => 'Missing Stripe signature.',
            ], 400);
        }

        try {
            $event = Webhook::constructEvent(
                $payload,
                $signature,
                $webhookSecret
            );

            Log::info('Stripe webhook received.', [
                'event_type' => $event->type,
                'event_id' => $event->id,
                'payment_intent_id' => $event->data->object->id ?? null,
            ]);

        } catch (\UnexpectedValueException | SignatureVerificationException $exception) {
            return response()->json([
                'message' => 'Invalid webhook signature or payload.',
            ], 400);
        }

        switch ($event->type) {
            case 'payment_intent.succeeded':
                $this->handlePaymentSucceeded($event->data->object);
                break;

            case 'payment_intent.canceled':
                $this->handlePaymentCanceled($event->data->object);
                break;

            case 'payment_intent.payment_failed':
                // Keep the payment pending to allow another attempt
                // within the 15-minute payment window.
                break;

            case 'refund.created':
            case 'refund.updated':
            case 'refund.failed':
                $this->handleRefundUpdated($event->data->object);
                break;

        }

        return response()->json([
            'message' => 'Webhook received successfully.',
        ], 200);
    }

    private function handlePaymentSucceeded($intent)
    {
        $payment = Payment::where(
            'stripePaymentIntentId',
            $intent->id
        )->first();

        if (!$payment) {
            Log::warning('No local payment found for successful PaymentIntent.', [
                'payment_intent_id' => $intent->id,
            ]);

            return;
        }

        $expectedAmount = (int) round((float) $payment->amount * 100);
        $expectedCurrency = strtolower(config('services.stripe.currency'));

        $metadataPaymentId = $intent->metadata->payment_id ?? null;
        $metadataBookingId = $intent->metadata->booking_id ?? null;

        if (
            (int) $metadataPaymentId !== $payment->id ||
            (int) $metadataBookingId !== $payment->bookingId ||
            (int) $intent->amount_received !== $expectedAmount ||
            strtolower($intent->currency) !== $expectedCurrency
        ) {
            Log::error('Stripe PaymentIntent validation failed.', [
                'payment_id' => $payment->id,
                'payment_intent_id' => $intent->id,
            ]);

            return;
        }

        $shouldRefund = DB::transaction(function () use ($payment) {

            // Lock the booking first.
            $booking = Booking::whereKey($payment->bookingId)
                ->lockForUpdate()
                ->first();

            if (!$booking) {
                Log::error('Booking not found for successful payment.', [
                    'payment_id' => $payment->id,
                ]);

                return false;
            }

            // Lock the payment second.
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment || $lockedPayment->status !== 'pending') {
                return false;
            }

            $lockedPayment->update([
                'status' => 'succeeded',
            ]);

            return $booking->status === 'Canceled';
        });

        if ($shouldRefund) {
            Log::warning('Payment succeeded after booking cancellation. Creating refund.', [
                'payment_id' => $payment->id,
                'booking_id' => $payment->bookingId,
            ]);

            app(StripeRefundService::class)->refund($payment);
        }
    }



    private function handlePaymentCanceled($intent)
    {
        $payment = Payment::where(
            'stripePaymentIntentId',
            $intent->id
        )->first();

        if (!$payment) {
            return;
        }

        DB::transaction(function () use ($payment) {

            // Lock the booking first.
            $booking = Booking::whereKey($payment->bookingId)
                ->lockForUpdate()
                ->first();

            // Lock the payment second.
            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment || $lockedPayment->status !== 'pending') {
                return;
            }

            $lockedPayment->update([
                'status' => 'failed',
            ]);

            if (!$booking || $booking->status !== 'Confirmed') {
                return;
            }

            $booking->update([
                'status' => 'Canceled',
                'canceledAt' => now(),
                'cancellationReason' => 'Payment was canceled.',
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

    private function handleRefundUpdated($refund)
    {
        $payment = Payment::where('stripeRefundId', $refund->id)
            ->first();

        if (!$payment && $refund->payment_intent) {
            $payment = Payment::where(
                'stripePaymentIntentId',
                $refund->payment_intent
            )->first();
        }

        if (!$payment) {
            Log::warning('No local payment found for Stripe refund.', [
                'refund_id' => $refund->id,
                'payment_intent_id' => $refund->payment_intent,
            ]);

            return;
        }

        if (
            $refund->payment_intent !== $payment->stripePaymentIntentId
        ) {
            Log::error('Stripe refund validation failed.', [
                'payment_id' => $payment->id,
                'refund_id' => $refund->id,
            ]);

            return;
        }

        DB::transaction(function () use ($payment, $refund) {

            $lockedPayment = Payment::whereKey($payment->id)
                ->lockForUpdate()
                ->first();

            if (!$lockedPayment) {
                return;
            }

            // Do not overwrite a final refund status with an older event.
            $finalStatuses = ['succeeded', 'failed', 'canceled'];

            if (
                in_array($lockedPayment->refundStatus, $finalStatuses, true) &&
                $lockedPayment->refundStatus !== $refund->status
            ) {
                return;
            }

            $lockedPayment->update([
                'stripeRefundId' => $refund->id,
                'refundStatus' => $refund->status,

                'status' => $refund->status === 'succeeded'
                    ? 'refunded'
                    : (in_array($refund->status, ['failed', 'canceled'], true)
                        ? 'succeeded'
                        : $lockedPayment->status),

                'refundedAt' => $refund->status === 'succeeded'
                    ? ($lockedPayment->refundedAt ?? now())
                    : null,
            ]);
        });
    }
}

