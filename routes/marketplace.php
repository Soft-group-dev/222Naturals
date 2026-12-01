<?php

use App\Enums\MarketplacePermission as Ability;
use App\Http\Controllers\MarketplaceCatalogController;
use App\Http\Controllers\MarketplaceOrderController;
use App\Http\Controllers\MarketplaceRfqController;
use App\Http\Controllers\ProductReviewController;
use Illuminate\Support\Facades\Route;

Route::get('api/marketplace/catalog', [MarketplaceCatalogController::class, 'index'])->middleware('throttle:catalog')->name('marketplace.catalog');
Route::get('marketplace/products/{product}/image/{file}', [MarketplaceCatalogController::class, 'productImage'])
    ->where('file', '[A-Za-z0-9]{40}\.(?:jpe?g|png|webp)')->name('marketplace.products.image');
Route::get('api/marketplace/checkout/options', [MarketplaceOrderController::class, 'options'])
    ->middleware('throttle:catalog')->name('marketplace.checkout.options');

Route::prefix('api/marketplace/services/{service}/reviews')->where(['service' => 'catalog-[1-9][0-9]{0,17}'])
    ->name('marketplace.service-reviews.')->group(function () {
        Route::get('/', [ProductReviewController::class, 'index'])->middleware('throttle:catalog')->name('index');
        Route::put('/', [ProductReviewController::class, 'update'])->middleware(['auth', 'throttle:marketplace-api'])->name('update');
    });

Route::prefix('api/marketplace/products/{product}/reviews')->where(['product' => 'catalog-[1-9][0-9]{0,17}'])
    ->name('marketplace.product-reviews.')->group(function () {
        Route::get('/', [ProductReviewController::class, 'index'])->middleware('throttle:catalog')->name('index');
        Route::put('/', [ProductReviewController::class, 'update'])->middleware(['auth', 'throttle:marketplace-api'])->name('update');
    });

Route::prefix('api/marketplace')->name('marketplace.')->middleware(['auth', 'throttle:marketplace-api'])->group(function () {
    Route::get('skus/{sku}/price', [MarketplaceOrderController::class, 'price'])->name('skus.price');
    Route::post('skus/{sku}/orders', [MarketplaceOrderController::class, 'store'])->name('orders.store');
    Route::get('checkout', [MarketplaceOrderController::class, 'quoteCart'])->name('checkout.quote');
    Route::post('checkout', [MarketplaceOrderController::class, 'storeCart'])->name('checkout.store');
    Route::get('checkout/{checkout:reference}', [MarketplaceOrderController::class, 'receipt'])->name('checkout.receipt');
    Route::get('orders', [MarketplaceOrderController::class, 'history'])->name('orders.history');
    Route::get('vendors/{vendor}/orders', [MarketplaceOrderController::class, 'vendorHistory'])->name('vendors.orders');
    Route::get('orders/{order}', [MarketplaceOrderController::class, 'show'])->name('orders.show');
    Route::put('orders/{order}/escrow', [MarketplaceOrderController::class, 'hold'])->can(Ability::ManageFinances)->name('orders.hold');
    Route::put('orders/{order}/fulfillment', [MarketplaceOrderController::class, 'fulfillment'])->name('orders.fulfillment');
    Route::put('orders/{order}/release', [MarketplaceOrderController::class, 'release'])->name('orders.release');
    Route::get('vendors/{vendor}/balances', [MarketplaceOrderController::class, 'balances'])->name('vendors.balances');
    Route::post('orders/{order}/disputes', [MarketplaceCatalogController::class, 'openDispute'])->name('orders.disputes.store');

    Route::post('vendors', [MarketplaceCatalogController::class, 'register'])->can(Ability::CreateVendorProfile)->name('vendors.store');
    Route::post('vendors/{vendor}/kyb', [MarketplaceCatalogController::class, 'submitKyb'])->can(Ability::SubmitVendorKyb, 'vendor')->name('vendors.kyb');
    Route::get('vendors/{vendor}/products', [MarketplaceCatalogController::class, 'supplierProducts'])->name('vendors.products.index');
    Route::post('vendors/{vendor}/products', [MarketplaceCatalogController::class, 'submitProduct'])->name('vendors.products.store');
    Route::put('products/{product}', [MarketplaceCatalogController::class, 'reviseProduct'])->name('products.update');
    Route::post('products/{product}/skus', [MarketplaceCatalogController::class, 'addSku'])->name('products.skus.store');
    Route::put('skus/{sku}', [MarketplaceCatalogController::class, 'reviseSku'])->name('skus.update');
    Route::put('skus/{sku}/tiers', [MarketplaceCatalogController::class, 'tiers'])->name('skus.tiers');

    Route::get('rfqs', [MarketplaceRfqController::class, 'index'])->name('rfqs.index');
    Route::post('rfqs', [MarketplaceRfqController::class, 'store'])->can(Ability::CreateRfq)->name('rfqs.store');
    Route::get('rfqs/{rfq}/quotations', [MarketplaceRfqController::class, 'quotations'])->name('rfqs.quotations.index');
    Route::put('rfqs/{rfq}/quotations/{quotation}/accept', [MarketplaceRfqController::class, 'accept'])->name('rfqs.quotations.accept');
    Route::get('vendors/{vendor}/rfqs', [MarketplaceRfqController::class, 'available'])->name('vendors.rfqs.index');
    Route::post('vendors/{vendor}/rfqs/{rfq}/quotations', [MarketplaceRfqController::class, 'submit'])
        ->can(Ability::ManageQuotations, 'vendor')->name('vendors.rfqs.quotations.store');
});
