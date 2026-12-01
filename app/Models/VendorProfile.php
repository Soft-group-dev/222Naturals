<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class VendorProfile extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'user_id',
        'company_name',
        'license_number',
        'factory_address',
        'is_verified',
        'response_time_avg',
        'rating',
    ];

    protected function casts(): array
    {
        return [
            'is_verified' => 'boolean',
            'response_time_avg' => 'integer',
            'rating' => 'decimal:2',
            'kyb_documents' => 'array',
            'reviewed_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<VendorSubAccount, $this> */
    public function subAccounts(): HasMany
    {
        return $this->hasMany(VendorSubAccount::class, 'vendor_id');
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'vendor_id');
    }

    /** @return HasMany<RfqQuotation, $this> */
    public function quotations(): HasMany
    {
        return $this->hasMany(RfqQuotation::class, 'vendor_id');
    }

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'vendor_id');
    }

    /** @return HasMany<VendorBalanceEntry, $this> */
    public function balanceEntries(): HasMany
    {
        return $this->hasMany(VendorBalanceEntry::class, 'vendor_id');
    }
}
