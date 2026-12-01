<?php

namespace App\Services;

use App\Enums\MarketplacePermission as Ability;
use App\Enums\RfqQuotationStatus;
use App\Enums\RfqStatus;
use App\Models\Order;
use App\Models\Rfq;
use App\Models\RfqQuotation;
use App\Models\User;
use App\Models\VendorProfile;
use App\Support\MarketplaceMoney;
use DateTimeInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class RfqService
{
    public function __construct(private OrderEscrowService $orders) {}

    /** @param array<array-key, mixed> $specifications */
    public function create(User $buyer, string $title, array $specifications, int $quantity, DateTimeInterface $deadline, string $currency, ?string $targetPrice): Rfq
    {
        Gate::forUser($buyer)->authorize(Ability::CreateRfq);

        if ($quantity < 1 || $quantity > PricingCalculatorService::MAX_QUANTITY || $deadline <= now()) {
            throw ValidationException::withMessages(['rfq' => 'Miqdor va taklif muddati yaroqli bo‘lishi kerak.']);
        }

        if (preg_match('/\A[A-Z]{3}\z/', $currency) !== 1) {
            throw ValidationException::withMessages(['currency' => 'Valyuta uchta bosh harf bilan ko‘rsatilishi kerak.']);
        }

        $target = $targetPrice === null ? null : (string) MarketplaceMoney::parse($targetPrice, 'target_price');

        return DB::transaction(fn (): Rfq => $buyer->rfqs()->create([
            'title' => $title,
            'specifications' => $specifications,
            'quantity' => $quantity,
            'deadline' => $deadline,
            'currency' => $currency,
            'target_price' => $target,
        ]));
    }

    /** @return LengthAwarePaginator<int, Rfq> */
    public function buyerRequests(User $buyer): LengthAwarePaginator
    {
        return $buyer->rfqs()->latest()->paginate(25);
    }

    /** @return LengthAwarePaginator<int, Rfq> */
    public function supplierRequests(User $actor, VendorProfile $vendor): LengthAwarePaginator
    {
        Gate::forUser($actor)->authorize(Ability::ViewSupplierRfqs, $vendor);

        return Rfq::query()
            ->where('status', RfqStatus::Open->value)
            ->where('deadline', '>', now())
            ->whereNotNull('buyer_id')
            ->where('buyer_id', '!=', $actor->id)
            ->where('buyer_id', '!=', $vendor->user_id)
            ->orderBy('deadline')->orderBy('id')
            ->paginate(25);
    }

    /** @return LengthAwarePaginator<int, RfqQuotation> */
    public function quotationsForBuyer(User $buyer, Rfq $rfq): LengthAwarePaginator
    {
        $this->authorizeBuyer($buyer, $rfq);

        return $rfq->quotations()->with('vendor:id,company_name')->orderBy('id')->paginate(25);
    }

    public function submitQuotation(User $actor, VendorProfile $vendor, Rfq $rfq, string $offeredPrice, int $deliveryDays, ?string $notes): RfqQuotation
    {
        $price = MarketplaceMoney::parse($offeredPrice, 'offered_price');

        if ($price->isZero() || $deliveryDays < 1 || $deliveryDays > PricingCalculatorService::MAX_QUANTITY) {
            throw ValidationException::withMessages(['quotation' => 'Taklif narxi va yetkazish muddati noldan katta bo‘lishi kerak.']);
        }

        return DB::transaction(function () use ($actor, $vendor, $rfq, $price, $deliveryDays, $notes): RfqQuotation {
            $rfq = $this->lockRequest($rfq);
            $vendor = VendorProfile::query()->whereKey($vendor->id)->whereHas('user', fn ($query) => $query->whereNull('blocked_at'))->firstOrFail();
            Gate::forUser($actor)->authorize(Ability::ManageQuotations, $vendor);

            if ($rfq->buyer_id === $vendor->user_id || $rfq->buyer_id === $actor->id) {
                throw new AuthorizationException;
            }

            $existing = $rfq->quotations()->withTrashed()->where('vendor_id', $vendor->id)->first();

            if ($existing !== null) {
                if (! $existing->trashed() && $existing->offered_price === (string) $price
                    && $existing->delivery_days === $deliveryDays && $existing->notes === $notes) {
                    return $existing;
                }

                throw ValidationException::withMessages(['quotation' => 'Bu sotuvchi mazkur RFQ uchun allaqachon taklif yuborgan.']);
            }

            $this->ensureOpen($rfq);
            MarketplaceMoney::forStorage($price->multipliedBy($rfq->quantity), 'offered_price');

            return $rfq->quotations()->create([
                'vendor_id' => $vendor->id,
                'offered_price' => (string) $price,
                'delivery_days' => $deliveryDays,
                'notes' => $notes,
            ]);
        }, attempts: 3);
    }

    public function acceptQuotation(User $buyer, Rfq $rfq, RfqQuotation $quotation): Order
    {
        return DB::transaction(function () use ($buyer, $rfq, $quotation): Order {
            $rfq = $this->lockRequest($rfq);
            $this->authorizeBuyer($buyer, $rfq);
            $quotation = $rfq->quotations()->whereKey($quotation->id)->firstOrFail();

            if ($rfq->status === RfqStatus::Awarded && $quotation->status === RfqQuotationStatus::Accepted) {
                $order = $quotation->order()->firstOrFail();

                if (! $order->trashed()) {
                    return $order;
                }
            }

            Gate::forUser($buyer)->authorize(Ability::PurchaseWholesale);
            $this->ensureOpen($rfq);

            if ($quotation->status !== RfqQuotationStatus::Pending
                || ! VendorProfile::query()->whereKey($quotation->vendor_id)->whereHas('user', fn ($query) => $query->whereNull('blocked_at'))->exists()) {
                throw ValidationException::withMessages(['quotation' => 'Bu taklifni qabul qilib bo‘lmaydi.']);
            }

            $order = $this->orders->placeQuotedOrder($buyer, $rfq, $quotation);
            $quotation->update(['status' => RfqQuotationStatus::Accepted]);
            $rfq->quotations()->where('status', RfqQuotationStatus::Pending->value)
                ->update(['status' => RfqQuotationStatus::Rejected->value]);
            $rfq->update(['status' => RfqStatus::Awarded]);

            return $order;
        }, attempts: 3);
    }

    private function lockRequest(Rfq $rfq): Rfq
    {
        return Rfq::query()->whereKey($rfq->id)->lockForUpdate()->firstOrFail();
    }

    private function ensureOpen(Rfq $rfq): void
    {
        if ($rfq->status !== RfqStatus::Open || $rfq->deadline <= now() || $rfq->buyer_id === null) {
            throw ValidationException::withMessages(['rfq' => 'RFQ takliflar uchun yopilgan.']);
        }
    }

    private function authorizeBuyer(User $buyer, Rfq $rfq): void
    {
        if ($rfq->buyer_id !== $buyer->id) {
            throw new AuthorizationException;
        }
    }
}
