<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\MarketplaceAnalytics;
use App\Services\MarketplaceAnalyticsDetails;
use App\Services\MarketplaceNavigation;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function show(Request $request, MarketplaceNavigation $navigation): Response
    {
        $menu = $navigation->forUser($this->authenticatedUser($request));

        return Inertia::render('marketplace-admin', [
            'access' => $menu['admin'],
            'sidebarNavigation' => $menu,
        ]);
    }

    public function analytics(Request $request, MarketplaceAnalytics $analytics, MarketplaceAnalyticsDetails $details): JsonResponse
    {
        $request->validate([
            'from' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'period' => ['sometimes', 'required', 'in:day,month'],
            'currency' => ['sometimes', 'required', 'string', 'regex:/\A[A-Z]{3}\z/'],
            'view' => ['sometimes', 'required', 'in:time,categories'],
            'product_page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);
        $view = $request->string('view')->toString();
        if ($view !== '') {
            $timezone = MarketplaceAnalyticsDetails::TIMEZONE;
            $today = CarbonImmutable::today($timezone);

            return response()->json($details->report(
                CarbonImmutable::parse($request->string('from', $today->subDays($view === 'categories' ? 364 : 29)->toDateString())->toString(), $timezone),
                CarbonImmutable::parse($request->string('to', $today->toDateString())->toString(), $timezone),
                $request->string('currency', 'UZS')->toString(),
                $view,
                $request->integer('product_page', 1),
            ));
        }
        $today = CarbonImmutable::today('UTC');

        return response()->json($analytics->report(
            CarbonImmutable::parse($request->string('from', $today->subDays(29)->toDateString())->toString(), 'UTC'),
            CarbonImmutable::parse($request->string('to', $today->toDateString())->toString(), 'UTC'),
            $request->string('period', 'day')->toString(),
            $request->string('currency', 'UZS')->toString(),
        ));
    }

    public function payments(): JsonResponse
    {
        return response()->json(Order::query()->select(['id', 'order_code', 'vendor_id', 'item_title', 'total_amount', 'currency', 'created_at', 'marketplace_checkout_id'])
            ->with(['vendor:id,company_name', 'marketplaceCheckout' => fn ($query) => $query
                ->select(['id', 'reference', 'payment_method', 'payment_url', 'customer', 'email', 'phone', 'note'])
                ->withCount('orders')->withSum('orders as total', 'total_amount')->withCasts(['total' => 'decimal:4'])])
            ->whereNotNull('total_amount')->whereNotNull('buyer_id')->whereNotNull('vendor_id')
            ->where(fn ($query) => $query->whereNull('marketplace_checkout_id')->orWhereIn('id', DB::table('orders')
                ->selectRaw('MIN(id)')->whereNotNull('marketplace_checkout_id')->whereNull('deleted_at')
                ->where('status', OrderStatus::Pending->value)->groupBy('marketplace_checkout_id')))
            ->where('status', OrderStatus::Pending->value)->latest('id')->paginate(20));
    }
}
