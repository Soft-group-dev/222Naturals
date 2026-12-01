<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\EscrowTransaction;
use App\Models\MarketplaceCheckout;
use App\Services\MarketplaceCheckoutOptions;
use App\Services\OrderEscrowService;
use App\Support\MarketplaceMoney;
use Brick\Math\BigDecimal;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminCheckoutPaymentController extends Controller
{
    public function link(Request $request, MarketplaceCheckout $checkout, MarketplaceCheckoutOptions $options): JsonResponse
    {
        $data = $request->validate(['url' => ['required', 'url:https', 'max:2000']]);
        $url = parse_url($data['url']);
        $host = $options->providerHost($checkout->payment_method);
        if ($host === null || strtolower($url['host'] ?? '') !== $host
            || isset($url['user']) || isset($url['pass']) || ($url['port'] ?? 443) !== 443) {
            throw ValidationException::withMessages(['url' => 'Tanlangan to‘lov tizimining rasmiy havolasini kiriting.']);
        }

        try {
            DB::transaction(function () use ($checkout, $data): void {
                $checkout = MarketplaceCheckout::query()->lockForUpdate()->findOrFail($checkout->id);
                if ($checkout->payment_reference !== null) {
                    throw ValidationException::withMessages(['url' => 'Tasdiqlangan to‘lov havolasini o‘zgartirib bo‘lmaydi.']);
                }
                if ($checkout->payment_url !== null && $checkout->payment_url !== $data['url']) {
                    throw ValidationException::withMessages(['url' => 'Bu buyurtma uchun to‘lov havolasi yuborilgan.']);
                }

                $checkout->forceFill([
                    'payment_url' => $data['url'],
                    'payment_url_hash' => hash('sha256', $data['url']),
                ])->save();
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['url' => 'Bu to‘lov havolasi boshqa buyurtmada ishlatilgan.']);
        }

        return response()->json(['saved' => true]);
    }

    public function confirm(Request $request, MarketplaceCheckout $checkout, OrderEscrowService $escrow, MarketplaceCheckoutOptions $options): JsonResponse
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:191'],
            'currency' => ['required', 'string', 'size:3'],
            'amount' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT],
        ]);
        $operator = $this->authenticatedUser($request);

        try {
            DB::transaction(function () use ($checkout, $data, $escrow, $operator, $options): void {
                $checkout = MarketplaceCheckout::query()->lockForUpdate()->findOrFail($checkout->id);
                $orders = $checkout->orders()->orderBy('id')->lockForUpdate()->get();
                $total = $orders->reduce(fn (BigDecimal $sum, $order): BigDecimal => $sum->plus($order->total_amount), BigDecimal::zero());
                if ($orders->isEmpty() || $orders->contains(fn ($order): bool => $order->currency !== $data['currency'])
                    || ! $total->isEqualTo(MarketplaceMoney::parse($data['amount'], 'amount'))) {
                    throw ValidationException::withMessages(['amount' => 'Summa va valyuta buyurtmaga mos kelishi kerak.']);
                }
                if ($checkout->payment_reference === $data['reference']) {
                    return;
                }
                if ($checkout->payment_reference !== null || $orders->contains(fn ($order): bool => $order->status !== OrderStatus::Pending->value)
                    || ($options->providerHost($checkout->payment_method) !== null && $checkout->payment_url === null)) {
                    throw ValidationException::withMessages(['reference' => 'Bu buyurtma uchun to‘lovni hozir tasdiqlab bo‘lmaydi.']);
                }
                if (EscrowTransaction::query()->where('gateway_ref', $data['reference'])->exists()) {
                    throw ValidationException::withMessages(['reference' => 'Bu to‘lov raqami avval ishlatilgan.']);
                }

                $checkout->update(['payment_reference' => $data['reference']]);
                foreach ($orders as $order) {
                    $escrow->hold($operator, $order, 'checkout:'.$checkout->reference.':'.$order->id, (string) $order->total_amount, $order->currency);
                }
            }, attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['reference' => 'Bu to‘lov raqami avval ishlatilgan.']);
        }

        return response()->json(['confirmed' => true]);
    }
}
