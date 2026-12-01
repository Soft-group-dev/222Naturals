<?php

use App\Enums\MarketplacePermission as Ability;
use App\Http\Controllers\AccountDashboardController;
use App\Http\Controllers\VendorSubAccountController;
use App\Http\Middleware\RecordMarketplaceVisit;
use App\Services\MarketplaceCatalog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(RecordMarketplaceVisit::class)->group(function () {
    Route::inertia('/', 'welcome')->name('home');
    Route::get('/search', fn (MarketplaceCatalog $catalog) => Inertia::render('welcome', [
        'catalogCategories' => $catalog->categories(),
    ]))->name('search');
    Route::inertia('/cart', 'welcome')->name('cart');
    Route::inertia('/checkout', 'welcome', ['initialPage' => 'checkout'])->name('checkout');
    // IDs 1–10 belonged to the retired sample catalog.
    Route::inertia('/product/{id}', 'welcome')
        ->where('id', '1[1-9]|[2-9][0-9]|[1-9][0-9]{2,}')
        ->name('product.show');
});

Route::middleware('auth')->group(function () {
    Route::get('/dashboard', AccountDashboardController::class)->can(Ability::AccessDashboard)->name('dashboard');

    Route::prefix('vendors/{vendor}/sub-accounts')->group(function () {
        Route::put('/{member}', [VendorSubAccountController::class, 'update'])
            ->can(Ability::ManageSubAccounts, 'vendor')
            ->name('vendors.sub-accounts.update');
        Route::delete('/{member}', [VendorSubAccountController::class, 'destroy'])
            ->can(Ability::ManageSubAccounts, 'vendor')
            ->name('vendors.sub-accounts.destroy');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/marketplace.php';
require __DIR__.'/admin.php';

Route::fallback(function (Request $request) {
    return Inertia::render('not-found')->toResponse($request)->setStatusCode(404);
});
