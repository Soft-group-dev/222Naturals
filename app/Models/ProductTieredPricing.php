<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** @property numeric-string $unit_price */
class ProductTieredPricing extends Model
{
    use SoftDeletes;

    protected $fillable = ['product_sku_id', 'min_qty', 'max_qty', 'unit_price'];

    protected function casts(): array
    {
        return [
            'min_qty' => 'integer',
            'max_qty' => 'integer',
            'unit_price' => 'decimal:4',
        ];
    }

    /** @return BelongsTo<ProductSku, $this> */
    public function productSku(): BelongsTo
    {
        return $this->belongsTo(ProductSku::class);
    }
}
