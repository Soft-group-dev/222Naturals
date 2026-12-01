<?php

namespace App\Models;

use App\Enums\RfqQuotationStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property RfqQuotationStatus $status
 * @property numeric-string $offered_price
 */
class RfqQuotation extends Model
{
    use SoftDeletes;

    protected $fillable = ['rfq_id', 'vendor_id', 'offered_price', 'delivery_days', 'notes', 'status'];

    protected $attributes = ['status' => RfqQuotationStatus::Pending->value];

    protected function casts(): array
    {
        return [
            'offered_price' => 'decimal:4',
            'delivery_days' => 'integer',
            'status' => RfqQuotationStatus::class,
        ];
    }

    /** @return BelongsTo<Rfq, $this> */
    public function rfq(): BelongsTo
    {
        return $this->belongsTo(Rfq::class)->withTrashed();
    }

    /** @return BelongsTo<VendorProfile, $this> */
    public function vendor(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class)->withTrashed();
    }

    /** @return HasOne<Order, $this> */
    public function order(): HasOne
    {
        return $this->hasOne(Order::class)->withTrashed();
    }
}
