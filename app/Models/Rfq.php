<?php

namespace App\Models;

use App\Enums\RfqStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property RfqStatus $status
 * @property CarbonImmutable $deadline
 */
class Rfq extends Model
{
    use SoftDeletes;

    protected $fillable = ['buyer_id', 'title', 'specifications', 'target_price', 'currency', 'quantity', 'deadline', 'status'];

    protected $attributes = ['status' => RfqStatus::Open->value];

    protected function casts(): array
    {
        return [
            'specifications' => 'array',
            'target_price' => 'decimal:4',
            'quantity' => 'integer',
            'deadline' => 'immutable_datetime',
            'status' => RfqStatus::class,
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<RfqQuotation, $this> */
    public function quotations(): HasMany
    {
        return $this->hasMany(RfqQuotation::class);
    }
}
