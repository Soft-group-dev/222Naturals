<?php

namespace App\Services;

use App\Enums\MarketplacePermission;
use App\Enums\MarketplaceRole;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Models\VendorProfile;
use Closure;
use Illuminate\Database\Eloquent\Builder;

class MarketplaceAuthorization
{
    public function allows(User $user, MarketplacePermission $permission, mixed $vendor = null): bool
    {
        if (! $permission->requiresVendor()) {
            if ($permission->isCustomerPermission()) {
                return Permission::query()->where('name', $permission->value)->exists();
            }

            return $this->grantingRoles($user, $permission) !== []
                || ($permission === MarketplacePermission::AccessDashboard && $user->vendorSubAccounts()
                    ->whereHas('vendor.user', $this->eligibleVendorOwner($permission))->exists());
        }

        if (! $vendor instanceof VendorProfile || ! $vendor->exists) {
            return false;
        }

        $vendor = VendorProfile::query()->whereKey($vendor->getKey())->first();

        if ($vendor === null) {
            return false;
        }

        $roles = $this->grantingRoles($user, $permission);

        if (in_array(MarketplaceRole::SuperAdmin, $roles, true)) {
            return true;
        }

        if ($vendor->user_id === $user->id && in_array(MarketplaceRole::Supplier, $roles, true)) {
            return true;
        }

        return $permission->isDelegable()
            && $this->hasDelegation($user, $vendor, $permission);
    }

    /** @return list<MarketplaceRole> */
    private function grantingRoles(User $user, MarketplacePermission $permission): array
    {
        $roles = $user->roles()
            ->whereHas('permissions', fn ($query) => $query->where('permissions.name', $permission->value))
            ->get(['roles.name']);

        return array_values($roles->map(fn (Role $role): MarketplaceRole => $role->name)->all());
    }

    private function hasDelegation(User $user, VendorProfile $vendor, MarketplacePermission $permission): bool
    {
        $membership = $user->vendorSubAccounts()->where('vendor_id', $vendor->getKey())->first();
        $permissions = $membership?->getAttribute('permissions');

        return is_array($permissions)
            && array_is_list($permissions)
            && in_array($permission->value, $permissions, true)
            && $vendor->user()->where($this->eligibleVendorOwner($permission))->exists();
    }

    /** @return Closure(Builder<User>): Builder<User> */
    private function eligibleVendorOwner(MarketplacePermission $permission): Closure
    {
        return fn (Builder $owners): Builder => $owners->whereNull('blocked_at')
            ->whereHas('roles', fn ($roles) => $roles
                ->whereIn('roles.name', [MarketplaceRole::Supplier->value, MarketplaceRole::SuperAdmin->value])
                ->whereHas('permissions', fn ($permissions) => $permissions->where('permissions.name', $permission->value))
            );
    }
}
