<?php

namespace App\Services;

use App\Enums\DisputeStatus;
use App\Enums\EscrowStatus;
use App\Enums\MarketplacePermission as Ability;
use App\Enums\OrderStatus;
use App\Enums\ReviewStatus;
use App\Models\EscrowTransaction;
use App\Models\Order;
use App\Models\ProductSku;
use App\Models\Rfq;
use App\Models\RfqQuotation;
use App\Models\User;
use App\Models\VendorProfile;
use App\Support\MarketplaceMoney;
use Brick\Math\RoundingMode;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderEscrowService
{
    public function __construct(private PricingCalculatorService $pricing, private CommissionService $commission) {}

    public function placeCatalogOrder(User $buyer, ProductSku $sku, int $quantity, string $requestKey, bool $sample = false, ?string $phone = null, ?string $shippingAddress = null, ?string $expectedSubtotal = null, ?string $expectedCurrency = null, ?string $customer = null): Order
    {
        return DB::transaction(function () use ($buyer, $sku, $quantity, $requestKey, $sample, $phone, $shippingAddress, $expectedSubtotal, $expectedCurrency, $customer): Order {
            $buyer = User::query()->whereKey($buyer->id)->lockForUpdate()->firstOrFail();
            $code = 'MP-'.substr(hash('sha256', $buyer->id.':'.strtolower($requestKey)), 0, 48);
            $existing = Order::withTrashed()->where('order_code', $code)->first();

            if ($existing !== null) {
                $item = $existing->items()->withTrashed()->first();

                if ($existing->trashed() || $existing->buyer_id !== $buyer->id
                    || $item?->product_sku_id !== $sku->id || $item->quantity !== $quantity || $existing->is_sample !== $sample
                    || $existing->phone !== ($phone ?? '') || $existing->fulfillment !== $shippingAddress
                    || ($customer !== null && $existing->customer !== $customer)) {
                    throw ValidationException::withMessages(['request_key' => 'Bu buyurtma kaliti boshqa so‘rov uchun ishlatilgan.']);
                }

                return $existing;
            }

            $sku = ProductSku::query()->whereKey($sku->id)->lockForUpdate()->firstOrFail();
            $product = $sku->product()->where('status', 'Faol')->where('moderation_status', ReviewStatus::Approved->value)->firstOrFail();
            $vendor = $this->activeVendor($product->vendor_id);
            $price = $this->pricing->calculate($sku, $quantity, applyTiers: ! $sample);
            $ability = match (true) {
                $sample => Ability::RequestSample,
                $price['tier_id'] !== null => Ability::PurchaseWholesale,
                default => Ability::PurchaseRetail,
            };
            Gate::forUser($buyer)->authorize($ability);

            if ($sample && $quantity !== 1) {
                throw ValidationException::withMessages(['quantity' => 'Namuna bir dona bo‘lishi kerak.']);
            }

            $this->ensureStock($sku, $quantity);

            if ($expectedSubtotal !== null && ((string) MarketplaceMoney::parse($expectedSubtotal, 'expected_subtotal') !== $price['subtotal']
                || $expectedCurrency !== $price['currency'])) {
                throw ValidationException::withMessages(['price' => 'Narx o‘zgardi. Joriy narxni qayta hisoblang.']);
            }

            $order = $this->newOrder($buyer, $vendor->id, $code, $product->title, $price['subtotal'], $price['currency'], category: $product->category, sample: $sample);
            $order->update([
                'phone' => $phone ?? '', 'fulfillment' => $shippingAddress,
                'customer' => $customer ?? $order->customer, 'pillar' => $product->kind,
            ]);
            $order->items()->create([
                'product_sku_id' => $sku->id,
                'title' => $product->title,
                'sku_code' => $sku->sku_code,
                'attributes' => $sku->getAttribute('attributes'),
                'category' => $product->category,
                'quantity' => $quantity,
                'unit_price' => $price['unit_price'],
            ]);

            return $order;
        }, attempts: 3);
    }

    /**
     * Called within the RFQ award transaction after the buyer, RFQ and quotation are validated.
     */
    public function placeQuotedOrder(User $buyer, Rfq $rfq, RfqQuotation $quotation): Order
    {
        return DB::transaction(function () use ($buyer, $rfq, $quotation): Order {
            $subtotal = MarketplaceMoney::forStorage(
                MarketplaceMoney::parse($quotation->offered_price, 'offered_price')->multipliedBy($rfq->quantity),
                'offered_price',
            );

            $order = $this->newOrder(
                $buyer, $quotation->vendor_id, 'RFQ-'.Str::ulid(), $rfq->title, $subtotal, $rfq->currency, $quotation->id,
            );
            $order->items()->create([
                'title' => $rfq->title,
                'attributes' => [
                    'specifications' => $rfq->getAttribute('specifications'),
                    'delivery_days' => $quotation->delivery_days,
                    'notes' => $quotation->notes,
                ],
                'quantity' => $rfq->quantity,
                'unit_price' => $quotation->offered_price,
            ]);

            return $order;
        });
    }

    public function hold(User $operator, Order $order, string $reference, string $amount, string $currency): EscrowTransaction
    {
        Gate::forUser($operator)->authorize(Ability::ManageFinances);
        $confirmedAmount = MarketplaceMoney::parse($amount, 'amount');

        if ($confirmedAmount->isZero()) {
            throw ValidationException::withMessages(['amount' => 'Tasdiqlangan summa noldan katta bo‘lishi kerak.']);
        }

        $amount = (string) $confirmedAmount;
        $reference = trim($reference);

        if ($reference === '' || strlen($reference) > 191) {
            throw ValidationException::withMessages(['gateway_ref' => 'To‘lov identifikatori 1–191 belgidan iborat bo‘lishi kerak.']);
        }

        try {
            return DB::transaction(function () use ($order, $reference, $amount, $currency): EscrowTransaction {
                $order = $this->lockOrder($order);

                if ($order->total_amount !== $amount || $order->currency !== $currency) {
                    throw ValidationException::withMessages(['amount' => 'Tasdiqlangan summa va valyuta buyurtmaga mos kelishi kerak.']);
                }

                $existing = $order->escrowTransaction()->first();

                if ($existing !== null && $existing->gateway_ref === $reference && $existing->amount === $amount && $existing->held_at !== null) {
                    return $existing;
                }

                if ($existing !== null || $order->status !== OrderStatus::Pending->value || $order->buyer_id === null || $order->vendor_id === null) {
                    throw ValidationException::withMessages(['status' => 'Bu buyurtma uchun to‘lov qabul qilib bo‘lmaydi.']);
                }

                $this->activeVendor($order->vendor_id);
                $items = $order->items()->orderBy('product_sku_id')->get();

                if ($items->isEmpty()) {
                    throw ValidationException::withMessages(['order' => 'Buyurtmada mahsulot bandlari mavjud emas.']);
                }

                foreach ($items as $item) {
                    if ($item->product_sku_id !== null) {
                        $sku = ProductSku::query()->whereKey($item->product_sku_id)->lockForUpdate()->firstOrFail();
                        $this->ensureStock($sku, $item->quantity);
                        $sku->decrement('stock', $item->quantity);
                    }
                }

                $escrow = $order->escrowTransaction()->create([
                    'amount' => $amount,
                    'gateway_ref' => $reference,
                    'held_at' => now(),
                ]);
                $order->update(['status' => OrderStatus::EscrowHeld]);

                return $escrow;
            }, attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['gateway_ref' => 'Bu to‘lov identifikatori avval ishlatilgan.']);
        }
    }

    public function advanceFulfillment(User $actor, Order $order, OrderStatus $next): Order
    {
        return DB::transaction(function () use ($actor, $order, $next): Order {
            $order = $this->lockOrder($order);
            $vendor = $this->activeVendor($order->vendor_id);
            Gate::forUser($actor)->authorize(Ability::ManageVendorOrders, $vendor);
            $escrow = $order->escrowTransaction()->first();

            $allowed = match ($order->status) {
                OrderStatus::EscrowHeld->value => [OrderStatus::InProduction, OrderStatus::Shipped],
                OrderStatus::InProduction->value => [OrderStatus::Shipped],
                OrderStatus::Shipped->value => [OrderStatus::Delivered],
                default => [],
            };

            if ($escrow?->status !== EscrowStatus::Held || $escrow->held_at === null
                || (! in_array($next, $allowed, true) && $order->status !== $next->value)
                || ! in_array($next, [OrderStatus::InProduction, OrderStatus::Shipped, OrderStatus::Delivered], true)) {
                throw ValidationException::withMessages(['status' => 'Buyurtmani bu holatga o‘tkazib bo‘lmaydi.']);
            }

            $order->update(['status' => $next]);

            return $order;
        }, attempts: 3);
    }

    public function release(User $buyer, Order $order): EscrowTransaction
    {
        return DB::transaction(function () use ($buyer, $order): EscrowTransaction {
            $order = $this->lockOrder($order);
            $this->authorizeBuyer($buyer, $order);
            $escrow = $order->escrowTransaction()->first();

            if ($escrow?->status === EscrowStatus::Released && $order->status === OrderStatus::Completed->value) {
                return $escrow;
            }

            if ($order->status !== OrderStatus::Delivered->value || $escrow?->status !== EscrowStatus::Held
                || $escrow->held_at === null || $order->vendor_id === null
                || $order->disputes()->where('status', '!=', DisputeStatus::Resolved->value)->exists()) {
                throw ValidationException::withMessages(['status' => 'Eskrouni faqat yetkazilgan buyurtma uchun bo‘shatish mumkin.']);
            }

            return $this->settleHeldFunds($order, $escrow);
        }, attempts: 3);
    }

    /** The caller holds the order lock and has authorized the release. */
    public function settleHeldFunds(Order $order, EscrowTransaction $escrow): EscrowTransaction
    {
        if ($escrow->status !== EscrowStatus::Held || $escrow->order_id !== $order->id
            || $escrow->held_at === null || $order->total_amount !== $escrow->amount) {
            throw ValidationException::withMessages(['status' => 'Eskrou mablag‘i mavjud emas.']);
        }

        $payout = MarketplaceMoney::parse($escrow->amount, 'amount')
            ->minus(MarketplaceMoney::parse($order->commission_fee, 'commission_fee'));
        $order->vendor()->firstOrFail()->balanceEntries()->create([
            'escrow_transaction_id' => $escrow->id,
            'currency' => $order->currency,
            'amount' => MarketplaceMoney::forStorage($payout, 'commission_fee'),
        ]);
        $escrow->update(['status' => EscrowStatus::Released, 'released_at' => now()]);
        $order->update(['status' => OrderStatus::Completed]);

        return $escrow;
    }

    public function viewOrder(User $actor, Order $order): Order
    {
        if ($order->buyer_id !== $actor->id && Gate::forUser($actor)->denies(Ability::ManageFinances)) {
            Gate::forUser($actor)->authorize(Ability::ViewVendorOrders, $order->vendor()->first());
        }

        return $order->load('items');
    }

    /** @return LengthAwarePaginator<int, Order> */
    public function orderHistory(User $actor, ?VendorProfile $vendor = null): LengthAwarePaginator
    {
        if ($vendor !== null) {
            Gate::forUser($actor)->authorize(Ability::ViewVendorOrders, $vendor);
        }

        $orders = $vendor === null ? $actor->orders() : $vendor->orders();

        return $orders->select([
            'id', 'order_code', 'vendor_id', 'item_title', 'status', 'currency', 'total_amount', 'is_sample', 'created_at',
            'customer', 'phone', 'fulfillment', 'marketplace_checkout_id',
        ])->with($vendor === null ? ['vendor:id,company_name', 'marketplaceCheckout:id,reference'] : ['vendor:id,company_name'])
            ->whereNotNull('total_amount')->latest('id')->paginate(20);
    }

    /** @return array<string, string> */
    public function vendorBalances(User $actor, VendorProfile $vendor): array
    {
        Gate::forUser($actor)->authorize(Ability::ViewVendorBalance, $vendor);

        $totals = $vendor->balanceEntries()->select('currency')->selectRaw('SUM(amount) AS total')
            ->groupBy('currency')->withCasts(['total' => 'decimal:4'])->get();
        $balances = [];
        foreach ($totals as $total) {
            $balances[$total->currency] = (string) $total->getAttribute('total');
        }

        return $balances;
    }

    private function newOrder(User $buyer, int $vendorId, string $code, string $title, string $subtotal, string $currency, ?int $quotationId = null, ?string $category = null, bool $sample = false): Order
    {
        $amount = MarketplaceMoney::parse($subtotal, 'amount');

        if ($amount->isZero()) {
            throw ValidationException::withMessages(['amount' => 'Buyurtma summasi noldan katta bo‘lishi kerak.']);
        }

        $basisPoints = $this->commission->basisPoints($vendorId, $category);
        $commission = $amount->multipliedBy($basisPoints)->dividedBy(10000, 4, RoundingMode::HalfUp);

        return $buyer->orders()->create([
            'order_code' => $code,
            'customer' => $buyer->name,
            'item_title' => $title,
            'vendor_id' => $vendorId,
            'rfq_quotation_id' => $quotationId,
            'total_amount' => (string) $amount,
            'commission_fee' => (string) $commission,
            'shipping_cost' => '0.0000',
            'currency' => $currency,
            'payment' => 'escrow',
            'is_sample' => $sample,
        ]);
    }

    private function activeVendor(?int $id): VendorProfile
    {
        return VendorProfile::query()->whereKey($id)->whereHas('user', fn ($query) => $query->whereNull('blocked_at'))->firstOrFail();
    }

    private function lockOrder(Order $order): Order
    {
        return Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
    }

    private function authorizeBuyer(User $buyer, Order $order): void
    {
        if ($order->buyer_id !== $buyer->id) {
            throw new AuthorizationException;
        }
    }

    private function ensureStock(ProductSku $sku, int $quantity): void
    {
        if ($quantity < 1 || $sku->stock < $quantity) {
            throw ValidationException::withMessages(['quantity' => 'Tanlangan miqdor uchun zaxira yetarli emas.']);
        }
    }
}
