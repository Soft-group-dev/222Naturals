<?php

namespace App\Services;

use App\Enums\MarketplacePermission as Ability;
use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class VendorSubAccountService
{
    /** @param list<string> $permissions */
    public function setPermissions(User $actor, VendorProfile $vendor, User $member, string $roleTitle, array $permissions): void
    {
        DB::transaction(function () use ($actor, $vendor, $member, $roleTitle, $permissions): void {
            $vendor = $this->lockAuthorizedVendor($actor, $vendor);

            if ($vendor->user_id === $member->id || $member->blocked_at !== null) {
                throw ValidationException::withMessages(['member' => 'Do‘kon egasi yoki bloklangan akkauntni jamoaga qo‘shib bo‘lmaydi.']);
            }

            foreach ($permissions as $name) {
                $permission = Ability::tryFrom($name);

                if ($permission === null || ! $permission->isDelegable() || Gate::forUser($actor)->denies($permission, $vendor)) {
                    throw ValidationException::withMessages(['permissions' => 'Faqat sotuvchi delegatsiya qilishi mumkin bo‘lgan ruxsatlarni tanlang.']);
                }
            }

            $membership = $vendor->subAccounts()->withTrashed()->firstOrNew(['user_id' => $member->id]);
            $membership->fill(['role_title' => $roleTitle, 'permissions' => array_values(array_unique($permissions))]);
            $membership->deleted_at = null;
            $membership->save();
        }, attempts: 3);
    }

    public function revoke(User $actor, VendorProfile $vendor, User $member): void
    {
        DB::transaction(function () use ($actor, $vendor, $member): void {
            $vendor = $this->lockAuthorizedVendor($actor, $vendor);
            $vendor->subAccounts()->where('user_id', $member->id)->delete();
        }, attempts: 3);
    }

    private function lockAuthorizedVendor(User $actor, VendorProfile $vendor): VendorProfile
    {
        $vendor = VendorProfile::query()->whereKey($vendor->getKey())->lockForUpdate()->firstOrFail();
        Gate::forUser($actor)->authorize(Ability::ManageSubAccounts, $vendor);

        return $vendor;
    }
}
