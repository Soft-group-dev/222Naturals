<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'kind',
        'category',
        'sku',
        'title',
        'vendor',
        'vendor_id',
        'price',
        'old_price',
        'stock',
        'max_stock',
        'sales',
        'image',
        'images',
        'tag',
        'rating',
        'description',
        'specs',
        'option_groups',
        'attributes',
        'meta',
        'status',
    ];

    protected $attributes = ['moderation_status' => 'pending'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'old_price' => 'integer',
            'stock' => 'integer',
            'max_stock' => 'integer',
            'sales' => 'integer',
            'images' => 'array',
            'specs' => 'array',
            'option_groups' => 'array',
            'attributes' => 'array',
            'meta' => 'array',
            'reviewed_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<VendorProfile, $this> */
    public function vendorProfile(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class, 'vendor_id');
    }

    /** @return HasMany<ProductSku, $this> */
    public function skus(): HasMany
    {
        return $this->hasMany(ProductSku::class);
    }

    /**
     * Calculate final unit price based on selected options (e.g. ['Hajmi' => '50 ml', 'O‘lchami' => 'L']).
     *
     * @param  array<string, string>  $selectedOptions
     */
    public function resolvePrice(array $selectedOptions = []): int
    {
        $base = (int) $this->price;
        $groups = $this->getAttribute('option_groups');

        foreach (is_array($groups) ? $groups : [] as $group) {
            $groupName = $group['name'] ?? null;
            if (! $groupName || ! isset($selectedOptions[$groupName])) {
                continue;
            }

            $chosenLabel = $selectedOptions[$groupName];
            foreach ($group['values'] ?? [] as $val) {
                if (($val['label'] ?? null) === $chosenLabel) {
                    $base += (int) ($val['priceDelta'] ?? $val['price_delta'] ?? 0);
                    break;
                }
            }
        }

        return max(0, $base);
    }

    /**
     * Get a specific custom attribute/quality value by key.
     */
    public function getQuality(string $key, ?string $default = null): ?string
    {
        $qualities = $this->getAttribute('attributes');
        foreach (is_array($qualities) ? $qualities : [] as $attr) {
            if (isset($attr['key']) && mb_strtolower($attr['key']) === mb_strtolower($key)) {
                return (string) ($attr['value'] ?? $default);
            }
        }

        return $default;
    }
}
