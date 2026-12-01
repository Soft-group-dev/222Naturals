<?php

use App\Enums\MarketplacePermission as Ability;
use App\Http\Controllers\AdminCheckoutPaymentController;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\AdminModerationController;
use App\Http\Controllers\AdminSettingsController;
use Illuminate\Support\Facades\Route;

Route::get('/admin', [AdminDashboardController::class, 'show'])->middleware('auth')->can(Ability::AccessAdmin)->name('admin');

Route::prefix('api/admin')->name('admin.')->middleware(['auth', 'throttle:admin-api'])->can(Ability::AccessAdmin)->group(function () {
    Route::get('analytics', [AdminDashboardController::class, 'analytics'])->can(Ability::ViewAnalytics)->name('analytics');
    Route::get('payments', [AdminDashboardController::class, 'payments'])->can(Ability::ManageFinances)->name('payments');
    Route::put('payments/checkouts/{checkout:reference}/link', [AdminCheckoutPaymentController::class, 'link'])
        ->can(Ability::ManageFinances)->name('payments.checkouts.link');
    Route::put('payments/checkouts/{checkout:reference}/confirm', [AdminCheckoutPaymentController::class, 'confirm'])
        ->can(Ability::ManageFinances)->name('payments.checkouts.confirm');

    Route::middleware('can:'.Ability::ReviewVendorKyb->value)->group(function () {
        Route::get('vendors', [AdminModerationController::class, 'vendors'])->name('vendors');
        Route::put('vendors/{vendor}/review', [AdminModerationController::class, 'reviewVendor'])->name('vendors.review');
        Route::get('vendors/{vendor}/documents/{index}', [AdminModerationController::class, 'vendorDocument'])->whereNumber('index')->name('vendors.document');
    });
    Route::middleware('can:'.Ability::ModerateProducts->value)->group(function () {
        Route::get('products', [AdminModerationController::class, 'products'])->name('products');
        Route::put('products/{product}/review', [AdminModerationController::class, 'reviewProduct'])->name('products.review');
    });
    Route::middleware('can:'.Ability::ResolveDisputes->value)->group(function () {
        Route::get('disputes', [AdminModerationController::class, 'disputes'])->name('disputes');
        Route::put('disputes/{dispute}/review', [AdminModerationController::class, 'reviewDispute'])->name('disputes.review');
        Route::put('disputes/{dispute}/resolve', [AdminModerationController::class, 'resolveDispute'])->name('disputes.resolve');
        Route::get('disputes/{dispute}/documents/{index}', [AdminModerationController::class, 'disputeDocument'])->whereNumber('index')->name('disputes.document');
    });
    Route::middleware('can:'.Ability::ManageCommissions->value)->group(function () {
        Route::get('commissions', [AdminSettingsController::class, 'commissions'])->name('commissions');
        Route::put('commissions', [AdminSettingsController::class, 'saveCommission'])->name('commissions.save');
        Route::delete('commissions/{rule}', [AdminSettingsController::class, 'removeCommission'])->name('commissions.remove');
    });
    Route::get('users', [AdminSettingsController::class, 'users'])->can(Ability::ManageUsers)->name('users');
    Route::put('site-settings', [AdminSettingsController::class, 'updateSiteSettings'])->can(Ability::ManageSiteSettings)->name('site-settings.update');
    Route::put('users/{user}/roles', [AdminSettingsController::class, 'assignRoles'])->can(Ability::ManageRoles)->name('users.roles');
    Route::put('users/{user}/block', [AdminSettingsController::class, 'blockUser'])->can(Ability::ManageUsers)->name('users.block');
});
