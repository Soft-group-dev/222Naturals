<?php

namespace App\Services;

use App\Enums\MarketplacePermission as Ability;
use App\Models\Role;
use App\Models\User;
use App\Models\VendorProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;

/**
 * @phpstan-type VendorMenu array{id: int, name: string, products: bool, orders: bool, rfqs: bool, editSkus: bool, editTiers: bool, manageOrders: bool, submitQuotes: bool}
 */
class MarketplaceNavigation
{
    private const ADMIN_PERMISSIONS = [
        'analytics' => Ability::ViewAnalytics,
        'kyb' => Ability::ReviewVendorKyb,
        'products' => Ability::ModerateProducts,
        'disputes' => Ability::ResolveDisputes,
        'commissions' => Ability::ManageCommissions,
        'users' => Ability::ManageUsers,
        'roles' => Ability::ManageRoles,
        'payments' => Ability::ManageFinances,
        'site-settings' => Ability::ManageSiteSettings,
    ];

    /** @return array{admin: array<string, bool>, roles: list<string>, canAccessDashboard: bool, canBuy: bool, canSample: bool, canSupply: bool, vendors: list<VendorMenu>} */
    public function forUser(User $user): array
    {
        $gate = Gate::forUser($user);
        $admin = [];

        if ($gate->allows(Ability::AccessAdmin)) {
            foreach (self::ADMIN_PERMISSIONS as $section => $ability) {
                $admin[$section] = $gate->allows($ability);
            }
        }

        $roles = array_values($user->roles()->get(['roles.name'])->map(fn (Role $role): string => $role->name->value)->all());

        return [
            'admin' => $admin,
            'roles' => $roles ?: ['buyer'],
            'canAccessDashboard' => $gate->allows(Ability::AccessDashboard),
            'canBuy' => $gate->any([Ability::PurchaseRetail, Ability::PurchaseWholesale]),
            'canSample' => $gate->allows(Ability::RequestSample),
            'canSupply' => $gate->allows(Ability::CreateVendorProfile),
            'vendors' => $this->vendors($user),
        ];
    }

    /** @return list<VendorMenu> */
    private function vendors(User $user): array
    {
        $gate = Gate::forUser($user);
        $vendors = VendorProfile::query()
            ->where(fn (Builder $query) => $query->where('user_id', $user->id)
                ->orWhereHas('subAccounts', fn (Builder $members) => $members->where('user_id', $user->id)))
            ->orderBy('company_name')->orderBy('id')->get(['id', 'user_id', 'company_name']);
        $menu = [];

        foreach ($vendors as $vendor) {
            $products = $gate->allows(Ability::ManageProducts, $vendor);
            $orders = $gate->allows(Ability::ViewVendorOrders, $vendor);
            $rfqs = $gate->allows(Ability::ViewSupplierRfqs, $vendor);

            if ($products || $orders || $rfqs) {
                $menu[] = [
                    'id' => $vendor->id,
                    'name' => $vendor->company_name,
                    'products' => $products,
                    'orders' => $orders,
                    'rfqs' => $rfqs,
                    'editSkus' => $products && $gate->allows(Ability::ManageSkus, $vendor),
                    'editTiers' => $products && $gate->allows(Ability::ManageTieredPricing, $vendor),
                    'manageOrders' => $orders && $gate->allows(Ability::ManageVendorOrders, $vendor),
                    'submitQuotes' => $rfqs && $gate->allows(Ability::ManageQuotations, $vendor),
                ];
            }
        }

        return $menu;
    }
}
