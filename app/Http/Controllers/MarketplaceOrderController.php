<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\MarketplaceCheckout;
use App\Models\Order;
use App\Models\ProductSku;
use App\Models\User;
use App\Models\VendorProfile;
use App\Services\MarketplaceCheckoutOptions;
use App\Services\OrderEscrowService;
use App\Services\PricingCalculatorService;
use App\Support\MarketplaceMoney;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Ramsey\Uuid\Uuid;

class MarketplaceOrderController extends Controller
{
    public function __construct(private OrderEscrowService $orders, private PricingCalculatorService $pricing) {}

    public function price(Request $request, ProductSku $sku): JsonResponse
    {
        $request->validate(['quantity' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY]]);

        return response()->json($this->pricing->quote($sku, $request->integer('quantity')));
    }

    public function quoteCart(Request $request, MarketplaceCheckoutOptions $options): JsonResponse
    {
        $data = $request->validate($this->cartRules());
        $items = [];
        $totals = [];
        $requiresShipping = false;

        foreach ($data['items'] as $line) {
            $sku = ProductSku::query()->with('product')->whereKey($line['sku_id'])->firstOrFail();
            $quantity = (int) $line['quantity'];
            $price = $this->pricing->quote($sku, $quantity);
            if ($sku->stock < $quantity) {
                throw ValidationException::withMessages(['quantity' => 'Tanlangan miqdor uchun zaxira yetarli emas.']);
            }

            $items[$sku->id] = $price + ['stock' => $sku->stock];
            $currency = $price['currency'];
            $totals[$currency] = ($totals[$currency] ?? BigDecimal::zero())->plus($price['subtotal']);
            $requiresShipping = $requiresShipping || $sku->product?->kind === 'physical';
        }

        return response()->json([
            'items' => $items,
            'totals' => array_map(static fn (BigDecimal $amount): string => (string) $amount, $totals),
            'requires_shipping' => $requiresShipping,
            'options' => $this->checkoutOptions($options),
        ]);
    }

    public function options(MarketplaceCheckoutOptions $options): JsonResponse
    {
        return response()->json($this->checkoutOptions($options));
    }

    public function storeCart(Request $request, MarketplaceCheckoutOptions $options): JsonResponse
    {
        $data = $request->validate($this->cartRules() + [
            'request_key' => ['required', 'uuid'],
            'customer' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:64'],
            'email' => ['sometimes', 'required', 'email:rfc', 'max:255'],
            'delivery_method' => ['sometimes', 'required', 'in:courier,pickup,digital'],
            'payment_method' => ['sometimes', 'required', Rule::in(array_keys($options->paymentMethods()))],
            'shipping_address' => ['nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:1000'],
            'items.*.expected_subtotal' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT],
            'items.*.expected_currency' => ['required', 'string', 'regex:/\A[A-Z]{3}\z/'],
        ]);
        $buyer = $this->authenticatedUser($request);
        $lines = collect(Arr::array($data, 'items'))->sortBy('sku_id')->values()->all();
        $key = Str::lower($data['request_key']);
        $hash = hash('sha256', serialize([
            $data['customer'], $data['phone'], $data['email'] ?? $buyer->email,
            $data['payment_method'] ?? 'invoice', $data['delivery_method'] ?? null,
            $data['shipping_address'] ?? null, $data['note'] ?? null,
            array_map(static fn (array $line): array => [
                (int) $line['sku_id'], (int) $line['quantity'], $line['expected_subtotal'], $line['expected_currency'],
            ], $lines),
        ]));

        $checkout = DB::transaction(function () use ($data, $buyer, $key, $hash, $lines, $options): MarketplaceCheckout {
            User::query()->whereKey($buyer->id)->lockForUpdate()->firstOrFail();
            $existing = MarketplaceCheckout::query()->where('buyer_id', $buyer->id)->where('request_key', $key)->first();
            if ($existing) {
                if (! hash_equals($existing->request_hash, $hash)) {
                    throw ValidationException::withMessages(['request_key' => 'Bu buyurtma kaliti boshqa so‘rov uchun ishlatilgan.']);
                }

                return $existing;
            }

            $method = $data['payment_method'] ?? 'invoice';
            if (! $options->paymentMethods()[$method]) {
                throw ValidationException::withMessages(['payment_method' => 'Bu to‘lov usuli hozir faol emas.']);
            }

            $skus = ProductSku::query()->with('product')->whereKey(array_column($lines, 'sku_id'))->get()->keyBy('id');
            if ($skus->count() !== count($lines) || $skus->contains(fn (ProductSku $sku): bool => $sku->product === null)) {
                throw ValidationException::withMessages(['items' => 'Ayrim mahsulotlar savdoda mavjud emas.']);
            }
            $physical = $skus->contains(fn (ProductSku $sku): bool => $sku->product?->kind === 'physical');
            $delivery = $data['delivery_method'] ?? ($physical ? 'courier' : 'digital');
            if ($physical === ($delivery === 'digital') || ($delivery === 'pickup' && $options->pickupAddress() === null)) {
                throw ValidationException::withMessages(['delivery_method' => 'Savatga mos yetkazish usulini tanlang.']);
            }
            $address = match ($delivery) {
                'courier' => $data['shipping_address'] ?? null,
                'pickup' => $options->pickupAddress(),
                default => null,
            };
            if ($delivery === 'courier' && $address === null) {
                throw ValidationException::withMessages(['shipping_address' => 'Yetkazib berish manzilini kiriting.']);
            }
            if ($skus->pluck('currency')->unique()->count() !== 1) {
                throw ValidationException::withMessages(['items' => 'Turli valyutadagi mahsulotlarni alohida rasmiylashtiring.']);
            }
            if ($method !== 'invoice' && $skus->first()?->currency !== 'UZS') {
                throw ValidationException::withMessages(['payment_method' => 'Bu usul faqat UZS buyurtmalari uchun faol.']);
            }
            $checkout = MarketplaceCheckout::query()->create([
                'reference' => (string) Str::uuid(),
                'buyer_id' => $buyer->id,
                'request_key' => $key,
                'request_hash' => $hash,
                'payment_method' => $method,
                'delivery_method' => $delivery,
                'customer' => $data['customer'],
                'phone' => $data['phone'],
                'email' => $data['email'] ?? $buyer->email,
                'address' => $address,
                'note' => $data['note'] ?? null,
                'bank_details' => $method === 'bank_transfer' ? $options->bankDetails() : null,
            ]);

            foreach ($lines as $line) {
                /** @var ProductSku $sku */
                $sku = $skus->get($line['sku_id']);
                $order = $this->orders->placeCatalogOrder(
                    $buyer, $sku, (int) $line['quantity'], Uuid::uuid5($data['request_key'], (string) $sku->id)->toString(),
                    phone: $data['phone'], shippingAddress: $sku->product?->kind === 'physical' ? $address : null, expectedSubtotal: $line['expected_subtotal'],
                    expectedCurrency: $line['expected_currency'], customer: $data['customer'],
                );
                $order->marketplaceCheckout()->associate($checkout)->save();
            }

            return $checkout;
        }, attempts: 3);

        return response()->json($this->receiptData($checkout), 201);
    }

    public function receipt(Request $request, MarketplaceCheckout $checkout): JsonResponse
    {
        abort_unless($checkout->buyer_id === $this->authenticatedUser($request)->id, 404);

        return response()->json($this->receiptData($checkout))->header('Cache-Control', 'private, no-store');
    }

    /** @return array<string, mixed> */
    private function receiptData(MarketplaceCheckout $checkout): array
    {
        $orders = $checkout->orders()->orderBy('id')->get(['id', 'order_code', 'status', 'item_title', 'total_amount', 'currency']);
        $total = $orders->reduce(fn (BigDecimal $sum, Order $order): BigDecimal => $sum->plus($order->total_amount ?? '0'), BigDecimal::zero());

        return $checkout->only('reference', 'payment_method', 'delivery_method', 'customer', 'phone', 'email', 'address', 'note', 'bank_details', 'payment_url', 'payment_reference') + [
            'orders' => $orders,
            'total' => (string) $total,
            'currency' => $orders->first()?->currency,
        ];
    }

    /** @return array{payment_methods: array<string, bool>, pickup_address: ?string} */
    private function checkoutOptions(MarketplaceCheckoutOptions $options): array
    {
        return ['payment_methods' => $options->paymentMethods(), 'pickup_address' => $options->pickupAddress()];
    }

    /** @return array<string, list<string>> */
    private function cartRules(): array
    {
        return [
            'items' => ['required', 'array', 'list', 'max:20'],
            'items.*.sku_id' => ['required', 'integer', 'min:1', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
        ];
    }

    public function store(Request $request, ProductSku $sku): JsonResponse
    {
        $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:'.PricingCalculatorService::MAX_QUANTITY],
            'request_key' => ['required', 'uuid'],
            'sample' => ['sometimes', 'boolean'],
            'phone' => ['nullable', 'string', 'max:64'],
            'shipping_address' => ['nullable', 'string', 'max:255'],
            'expected_subtotal' => ['nullable', 'string', 'regex:'.MarketplaceMoney::FORMAT],
            'expected_currency' => ['required_with:expected_subtotal', 'nullable', 'string', 'regex:/\A[A-Z]{3}\z/'],
        ]);

        $order = $this->orders->placeCatalogOrder(
            $this->authenticatedUser($request), $sku, $request->integer('quantity'), $request->string('request_key')->toString(), $request->boolean('sample'),
            $request->filled('phone') ? $request->string('phone')->toString() : null,
            $request->filled('shipping_address') ? $request->string('shipping_address')->toString() : null,
            $request->filled('expected_subtotal') ? $request->string('expected_subtotal')->toString() : null,
            $request->filled('expected_currency') ? $request->string('expected_currency')->toString() : null,
        );

        return response()->json($order->load('items'), 201);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        return response()->json($this->orders->viewOrder($this->authenticatedUser($request), $order));
    }

    public function history(Request $request): JsonResponse
    {
        return response()->json($this->orders->orderHistory($this->authenticatedUser($request)));
    }

    public function vendorHistory(Request $request, VendorProfile $vendor): JsonResponse
    {
        return response()->json($this->orders->orderHistory($this->authenticatedUser($request), $vendor));
    }

    public function hold(Request $request, Order $order): JsonResponse
    {
        if ($order->marketplace_checkout_id !== null) {
            throw ValidationException::withMessages(['order' => 'Bu to‘lovni rasmiylashtirish raqami bo‘yicha tasdiqlang.']);
        }
        $request->validate([
            'gateway_ref' => ['required', 'string', 'max:191'],
            'amount' => ['required', 'string', 'regex:'.MarketplaceMoney::FORMAT],
            'currency' => ['required', 'string', 'regex:/\A[A-Z]{3}\z/'],
        ]);
        if (MarketplaceCheckout::query()->where('payment_reference', $request->string('gateway_ref')->toString())->exists()) {
            throw ValidationException::withMessages(['gateway_ref' => 'Bu to‘lov raqami avval ishlatilgan.']);
        }

        $escrow = $this->orders->hold(
            $this->authenticatedUser($request),
            $order,
            $request->string('gateway_ref')->toString(),
            $request->string('amount')->toString(),
            $request->string('currency')->toString(),
        );

        return response()->json($escrow);
    }

    public function fulfillment(Request $request, Order $order): JsonResponse
    {
        $request->validate(['status' => ['required', Rule::enum(OrderStatus::class)]]);

        return response()->json($this->orders->advanceFulfillment(
            $this->authenticatedUser($request), $order, OrderStatus::from($request->string('status')->toString()),
        ));
    }

    public function release(Request $request, Order $order): JsonResponse
    {
        $escrow = $this->orders->release($this->authenticatedUser($request), $order);

        return response()->json([
            'order_id' => $escrow->order_id,
            'status' => $escrow->status,
            'released_at' => $escrow->released_at,
        ]);
    }

    public function balances(Request $request, VendorProfile $vendor): JsonResponse
    {
        return response()->json(['balances' => (object) $this->orders->vendorBalances($this->authenticatedUser($request), $vendor)]);
    }
}
