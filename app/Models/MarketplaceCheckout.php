<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MarketplaceCheckout extends Model
{
    protected $fillable = [
        'reference', 'buyer_id', 'request_key', 'request_hash', 'payment_method',
        'delivery_method', 'customer', 'phone', 'email', 'address', 'note', 'bank_details', 'payment_url', 'payment_reference',
    ];

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
