<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\Request;

class SpecialistEarningsController extends Controller
{
    public function summary(Request $request)
    {
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.',
            ], 404);
        }

        $payments = $this->successfulPaymentsFor($specialist->id)->get(['amount']);
        $totals = [
            'grossCollected' => 0,
            'platformCommission' => 0,
            'specialistShare' => 0,
        ];

        foreach ($payments as $payment) {
            $allocation = $this->calculateAllocation($payment->amount);
            $totals['grossCollected'] += $allocation['amountCents'];
            $totals['platformCommission'] += $allocation['commissionCents'];
            $totals['specialistShare'] += $allocation['specialistShareCents'];
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'grossCollected' => $totals['grossCollected'] / 100,
                'platformCommission' => $totals['platformCommission'] / 100,
                'specialistShare' => $totals['specialistShare'] / 100,
            ],
        ], 200);
    }

    public function index(Request $request)
    {
        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.',
            ], 404);
        }

        $payments = $this->successfulPaymentsFor($specialist->id)
            ->with(['booking:id,specialistId,startsAt'])
            ->select(['id', 'bookingId', 'amount', 'status'])
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->query());

        $payments->setCollection($payments->getCollection()->map(function (Payment $payment) {
            $allocation = $this->calculateAllocation($payment->amount);

            return [
                'bookingId' => $payment->bookingId,
                'amount' => $allocation['amountCents'] / 100,
                'platformCommission' => $allocation['commissionCents'] / 100,
                'specialistShare' => $allocation['specialistShareCents'] / 100,
                'status' => $payment->status,
                'appointmentDate' => $payment->booking?->startsAt?->toISOString(),
            ];
        }));

        return response()->json([
            'status' => 'success',
            'data' => $payments,
        ], 200);
    }

    private function calculateAllocation(string|float $amount): array
    {
        $amountCents = (int) round((float) $amount * 100, 0, PHP_ROUND_HALF_UP);
        $commissionCents = (int) round($amountCents * 0.15, 0, PHP_ROUND_HALF_UP);

        return [
            'amountCents' => $amountCents,
            'commissionCents' => $commissionCents,
            'specialistShareCents' => $amountCents - $commissionCents,
        ];
    }

    private function successfulPaymentsFor(int $specialistId)
    {
        return Payment::query()
            ->where('status', 'succeeded')
            ->whereHas('booking', function ($query) use ($specialistId) {
                $query->where('specialistId', $specialistId);
            });
    }
}
