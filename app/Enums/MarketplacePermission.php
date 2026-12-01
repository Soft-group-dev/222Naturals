<?php

namespace App\Enums;

enum MarketplacePermission: string
{
    case AccessDashboard = 'dashboard.access';
    case AccessAdmin = 'admin.access';
    case ManageUsers = 'users.manage';
    case ManageRoles = 'roles.manage';
    case ManageSiteSettings = 'site_settings.manage';
    case ManageCommissions = 'commissions.manage';
    case ManageFinances = 'finances.manage';
    case ViewAnalytics = 'analytics.view';
    case ReviewVendorKyb = 'vendors.review_kyb';
    case ModerateProducts = 'products.moderate';
    case ResolveDisputes = 'disputes.resolve';

    case ManageProducts = 'products.manage';
    case ManageSkus = 'skus.manage';
    case ManageTieredPricing = 'tiered_pricing.manage';
    case ViewSupplierRfqs = 'rfqs.view_for_supplier';
    case ManageQuotations = 'rfqs.quote';
    case ManageSubAccounts = 'vendor_sub_accounts.manage';
    case ViewVendorBalance = 'vendor_balances.view';
    case SubmitVendorKyb = 'vendors.submit_kyb';
    case CreateVendorProfile = 'vendors.create_profile';
    case ViewVendorOrders = 'orders.view';
    case ManageVendorOrders = 'orders.manage';
    case UseVendorChat = 'vendor_chat.use';

    case PurchaseRetail = 'orders.purchase_retail';
    case PurchaseWholesale = 'orders.purchase_wholesale';
    case RequestSample = 'orders.request_sample';
    case CreateRfq = 'rfqs.create';

    public function isCustomerPermission(): bool
    {
        return match ($this) {
            self::PurchaseRetail, self::PurchaseWholesale, self::RequestSample, self::CreateRfq => true,
            default => false,
        };
    }

    public function isDelegable(): bool
    {
        return match ($this) {
            self::ManageProducts, self::ManageSkus, self::ManageTieredPricing,
            self::ViewSupplierRfqs, self::ManageQuotations,
            self::ViewVendorOrders, self::ManageVendorOrders, self::UseVendorChat => true,
            default => false,
        };
    }

    public function requiresVendor(): bool
    {
        return in_array($this, [self::ManageSubAccounts, self::ViewVendorBalance, self::SubmitVendorKyb], true)
            || $this->isDelegable();
    }
}
