<?php

namespace App\Models;

use App\Enums\DisputeStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** @property DisputeStatus $status */
class Dispute extends Model
{
    use SoftDeletes;

    protected $fillable = ['order_id', 'opened_by', 'reason', 'evidence', 'admin_decision', 'status', 'outcome', 'previous_order_status', 'resolved_by', 'resolved_at'];

    protected $attributes = ['status' => DisputeStatus::Open->value];

    protected function casts(): array
    {
        return [
            'evidence' => 'array',
            'status' => DisputeStatus::class,
            'resolved_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class)->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function opener(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }
}
