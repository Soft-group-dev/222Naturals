<?php

namespace App\Services;

use App\Enums\ReviewStatus;
use App\Models\ProductSku;
use App\Support\MarketplaceMoney;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

class PricingCalculatorService
{
    public const MAX_QUANTITY = 4_294_967_295;

    /** @return array{quantity: int, unit_price: string, subtotal: string, currency: string, tier_id: int|null} */
    public function quote(ProductSku $sku, int $quantity): array
    {
        $sku->product()->where('status', 'Faol')->where('moderation_status', ReviewStatus::Approved->value)
            ->whereHas('vendorProfile.user', fn (Builder $query) => $query->whereNull('blocked_at'))->firstOrFail();

        return $this->calculate($sku, $quantity);
    }

    /** @return array{quantity: int, unit_price: string, subtotal: string, currency: string, tier_id: int|null} */
    public function calculate(ProductSku $sku, int $quantity, bool $applyTiers = true): array
    {
        if ($quantity < 1 || $quantity > self::MAX_QUANTITY) {
            throw ValidationException::withMessages(['quantity' => 'Miqdor ruxsat etilgan oraliqda bo‘lishi kerak.']);
        }

        $tier = $applyTiers ? $sku->tieredPricings()
            ->whereBetween('min_qty', [1, $quantity])
            ->where(fn (Builder $query) => $query->whereNull('max_qty')->orWhere('max_qty', '>=', $quantity))
            ->orderByDesc('min_qty')
            ->first() : null;

        $unitPrice = MarketplaceMoney::parse($tier->unit_price ?? $sku->base_price, 'unit_price');

        return [
            'quantity' => $quantity,
            'unit_price' => (string) $unitPrice,
            'subtotal' => MarketplaceMoney::forStorage($unitPrice->multipliedBy($quantity), 'quantity'),
            'currency' => $sku->currency,
            'tier_id' => $tier?->id,
        ];
    }
}
