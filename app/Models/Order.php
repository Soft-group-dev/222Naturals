<?php

namespace App\Models;

use App\Enums\Incoterm;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property numeric-string|null $total_amount
 * @property numeric-string $commission_fee
 */
class Order extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'order_code',
        'customer',
        'phone',
        'item_title',
        'pillar',
        'amount',
        'margin',
        'fulfillment',
        'payment',
        'status',
        'buyer_id',
        'vendor_id',
        'rfq_quotation_id',
        'total_amount',
        'commission_fee',
        'shipping_cost',
        'currency',
        'incoterms',
        'is_sample',
    ];

    protected $attributes = ['status' => OrderStatus::Pending->value];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'margin' => 'integer',
            'total_amount' => 'decimal:4',
            'commission_fee' => 'decimal:4',
            'shipping_cost' => 'decimal:4',
            'incoterms' => Incoterm::class,
            'is_sample' => 'boolean',
        ];
    }

    /** @return Attribute<string|null, OrderStatus|string> */
    protected function status(): Attribute
    {
        return Attribute::make(
            get: static fn (?string $status): ?string => $status,
            set: static fn (OrderStatus|string $status): string => $status instanceof OrderStatus ? $status->value : $status,
        );
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<MarketplaceCheckout, $this> */
    public function marketplaceCheckout(): BelongsTo
    {
        return $this->belongsTo(MarketplaceCheckout::class);
    }

    /** @return BelongsTo<VendorProfile, $this> */
    public function vendor(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class)->withTrashed();
    }

    /** @return BelongsTo<RfqQuotation, $this> */
    public function rfqQuotation(): BelongsTo
    {
        return $this->belongsTo(RfqQuotation::class)->withTrashed();
    }

    /** @return HasMany<OrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** @return HasOne<EscrowTransaction, $this> */
    public function escrowTransaction(): HasOne
    {
        return $this->hasOne(EscrowTransaction::class)->withTrashed();
    }

    /** @return HasMany<Dispute, $this> */
    public function disputes(): HasMany
    {
        return $this->hasMany(Dispute::class);
    }
}
