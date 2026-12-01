<?php

namespace App\Models;

use App\Enums\EscrowStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property EscrowStatus $status
 * @property numeric-string $amount
 * @property CarbonImmutable|null $held_at
 * @property CarbonImmutable|null $released_at
 */
class EscrowTransaction extends Model
{
    use SoftDeletes;

    protected $fillable = ['order_id', 'amount', 'status', 'gateway_ref', 'held_at', 'released_at', 'refunded_at', 'refund_ref'];

    protected $attributes = ['status' => EscrowStatus::Held->value];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:4',
            'status' => EscrowStatus::class,
            'held_at' => 'immutable_datetime',
            'released_at' => 'immutable_datetime',
            'refunded_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class)->withTrashed();
    }
}
