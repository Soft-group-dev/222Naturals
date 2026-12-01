<?php

namespace App\Services;

use App\Enums\MarketplacePermission;
use App\Models\CommissionRule;
use App\Models\Product;
use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use LogicException;

class CommissionService
{
    public function basisPoints(int $vendorId, ?string $category): int
    {
        $keys = ['vendor:'.$vendorId, $category === null ? null : 'category:'.strtolower($category), 'global'];
        $rates = CommissionRule::query()->whereIn('scope_key', array_filter($keys))->pluck('basis_points', 'scope_key');

        foreach ($keys as $key) {
            if ($key !== null && $rates->has($key)) {
                return $rates->get($key);
            }
        }

        return $this->defaultRate();
    }

    /** @return array<string, mixed> */
    public function settings(): array
    {
        return [
            'default_basis_points' => $this->defaultRate(),
            'rules' => CommissionRule::query()->with('vendor:id,company_name')->orderBy('scope_key')->get(),
            'categories' => Product::query()->distinct()->orderBy('category')->pluck('category'),
            'vendors' => VendorProfile::query()->select('id', 'company_name')->orderBy('company_name')->get(),
        ];
    }

    public function save(User $actor, string $scope, ?int $vendorId, ?string $category, int $basisPoints): void
    {
        Gate::forUser($actor)->authorize(MarketplacePermission::ManageCommissions);

        DB::transaction(function () use ($scope, $vendorId, $category, $basisPoints): void {
            $key = match ($scope) {
                'global' => 'global',
                'vendor' => 'vendor:'.VendorProfile::query()->whereKey($vendorId)->firstOrFail()->id,
                'category' => 'category:'.$category,
                default => throw new LogicException('Unknown commission scope.'),
            };

            CommissionRule::query()->upsert([[
                'scope_key' => $key,
                'vendor_id' => $scope === 'vendor' ? $vendorId : null,
                'category' => $scope === 'category' ? $category : null,
                'basis_points' => $basisPoints,
                'deleted_at' => null,
            ]], ['scope_key'], ['basis_points', 'deleted_at']);
        }, attempts: 3);
    }

    public function remove(User $actor, CommissionRule $rule): void
    {
        Gate::forUser($actor)->authorize(MarketplacePermission::ManageCommissions);
        DB::transaction(fn () => $rule->delete());
    }

    private function defaultRate(): int
    {
        $rate = filter_var(config('marketplace.commission_basis_points'), FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 0, 'max_range' => 10000],
        ]);

        if ($rate === false) {
            throw new LogicException('MARKETPLACE_COMMISSION_BASIS_POINTS must be between 0 and 10000.');
        }

        return $rate;
    }
}
