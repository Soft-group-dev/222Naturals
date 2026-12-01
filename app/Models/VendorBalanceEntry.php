<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class VendorBalanceEntry extends Model
{
    use SoftDeletes;

    protected $fillable = ['vendor_id', 'escrow_transaction_id', 'currency', 'amount'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:4'];
    }

    /** @return BelongsTo<VendorProfile, $this> */
    public function vendor(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class)->withTrashed();
    }

    /** @return BelongsTo<EscrowTransaction, $this> */
    public function escrowTransaction(): BelongsTo
    {
        return $this->belongsTo(EscrowTransaction::class)->withTrashed();
    }
}
