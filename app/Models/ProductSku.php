<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/** @property numeric-string $base_price */
class ProductSku extends Model
{
    use SoftDeletes;

    protected $fillable = ['product_id', 'sku_code', 'attributes', 'base_price', 'currency', 'stock', 'image'];

    protected function casts(): array
    {
        return [
            'attributes' => 'array',
            'base_price' => 'decimal:4',
            'stock' => 'integer',
        ];
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return HasMany<ProductTieredPricing, $this> */
    public function tieredPricings(): HasMany
    {
        return $this->hasMany(ProductTieredPricing::class);
    }

    /** @return HasMany<OrderItem, $this> */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }
}
