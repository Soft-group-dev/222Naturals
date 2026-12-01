<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class OrderItem extends Model
{
    use SoftDeletes;

    protected $fillable = ['order_id', 'product_sku_id', 'title', 'sku_code', 'attributes', 'category', 'quantity', 'unit_price'];

    protected function casts(): array
    {
        return [
            'attributes' => 'array',
            'quantity' => 'integer',
            'unit_price' => 'decimal:4',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class)->withTrashed();
    }

    /** @return BelongsTo<ProductSku, $this> */
    public function productSku(): BelongsTo
    {
        return $this->belongsTo(ProductSku::class)->withTrashed();
    }
}
