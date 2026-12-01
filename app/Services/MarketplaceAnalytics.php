<?php

namespace App\Services;

use App\Enums\EscrowStatus;
use App\Enums\MarketplaceRole;
use App\Models\Order;
use App\Models\User;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MarketplaceAnalytics
{
    /** @return array<string, mixed> */
    public function report(CarbonImmutable $from, CarbonImmutable $to, string $period, string $currency): array
    {
        if ($from->greaterThan($to) || $from->diffInDays($to) > 366) {
            throw ValidationException::withMessages(['to' => 'Hisobot davri 366 kundan oshmasligi kerak.']);
        }

        $range = [$from->startOfDay(), $to->endOfDay()];
        $monthly = $period === 'month';
        $length = $monthly ? 7 : 10;
        $funded = DB::table('escrow_transactions as e')->join('orders as o', 'o.id', '=', 'e.order_id')
            ->where('o.currency', $currency)->whereNotNull('o.total_amount');

        $gmv = (clone $funded)->whereBetween('e.held_at', $range)->groupBy('bucket')
            ->selectRaw('SUBSTR(CAST(e.held_at AS CHAR(19)), 1, ?) AS bucket, SUM(o.total_amount - o.shipping_cost) AS amount', [$length])
            ->pluck('amount', 'bucket');
        $revenue = (clone $funded)->where('e.status', EscrowStatus::Released->value)
            ->whereBetween('e.released_at', $range)->groupBy('bucket')
            ->selectRaw('SUBSTR(CAST(e.released_at AS CHAR(19)), 1, ?) AS bucket, SUM(o.commission_fee) AS amount', [$length])
            ->pluck('amount', 'bucket');

        $newUsers = User::query()->whereBetween('users.created_at', $range)
            ->selectRaw('SUBSTR(CAST(users.created_at AS CHAR(19)), 1, ?) AS bucket, COUNT(*) AS total', [$length])->groupBy('bucket');
        $isSupplier = fn ($query) => $query->where('roles.name', MarketplaceRole::Supplier->value);
        $suppliers = (clone $newUsers)->whereHas('roles', $isSupplier)
            ->toBase()->pluck('total', 'bucket');
        $buyers = (clone $newUsers)->whereDoesntHave('roles')->toBase()->pluck('total', 'bucket');

        $trend = [];
        $format = $monthly ? 'Y-m' : 'Y-m-d';
        $point = $monthly ? $from->startOfMonth() : $from;
        $gross = BigDecimal::zero()->toScale(4);
        $net = BigDecimal::zero()->toScale(4);

        while ($point->lessThanOrEqualTo($to)) {
            $key = $point->format($format);
            $gmvAmount = $this->amount($gmv->get($key));
            $revenueAmount = $this->amount($revenue->get($key));
            $gross = $gross->plus($gmvAmount);
            $net = $net->plus($revenueAmount);
            $trend[] = [
                'date' => $key,
                'gmv' => $gmvAmount,
                'revenue' => $revenueAmount,
                'buyers' => (int) $buyers->get($key),
                'suppliers' => (int) $suppliers->get($key),
            ];
            $point = $monthly ? $point->addMonth() : $point->addDay();
        }

        $orders = Order::query()->whereNotNull('total_amount')
            ->where('currency', $currency)->whereBetween('created_at', $range);
        $distribution = (clone $orders)->toBase()
            ->groupBy('status')->selectRaw('status, COUNT(*) AS total')->orderByDesc('total')->get();
        $total = (int) $distribution->sum('total');
        $recentOrders = $orders->latest('created_at')->latest('id')->limit(5)
            ->get(['order_code', 'customer', 'total_amount', 'status', 'created_at']);

        $sales = (clone $funded)->whereBetween('e.held_at', $range)->where('e.status', '!=', EscrowStatus::Refunded->value);
        $category = "COALESCE(i.category, p.category, 'RFQ')";
        $topCategories = (clone $sales)->join('order_items as i', 'i.order_id', '=', 'o.id')
            ->leftJoin('product_skus as s', 's.id', '=', 'i.product_sku_id')
            ->leftJoin('products as p', 'p.id', '=', 's.product_id')
            ->whereNull('i.deleted_at')->selectRaw("$category AS name, SUM(i.quantity) AS units")
            ->groupByRaw($category)->orderByDesc('units')->orderBy('name')->limit(8)->get();
        $topSuppliers = (clone $sales)->join('vendor_profiles as v', 'v.id', '=', 'o.vendor_id')
            ->selectRaw('v.id, v.company_name AS name, COUNT(*) AS orders, SUM(o.total_amount - o.shipping_cost) AS amount')
            ->groupBy('v.id', 'v.company_name')->orderByDesc('amount')->orderBy('v.id')->limit(8)->get();

        return [
            'currency' => $currency,
            'currencies' => DB::table('orders')->whereNotNull('total_amount')->distinct()->orderBy('currency')->pluck('currency')->push('UZS')->unique()->values(),
            'summary' => [
                'gmv' => (string) $gross, 'revenue' => (string) $net,
                'orders' => $total, 'new_users' => (int) ($buyers->sum() + $suppliers->sum()),
            ],
            'trend' => $trend,
            'recent_orders' => $recentOrders,
            'statuses' => $distribution->map(fn ($row) => [
                'status' => $row->status, 'count' => (int) $row->total, 'percent' => round(100 * $row->total / $total, 2),
            ]),
            'categories' => $topCategories->map(fn ($row) => ['name' => $row->name, 'units' => (int) $row->units]),
            'suppliers' => $topSuppliers->map(fn ($row) => [
                'id' => $row->id, 'name' => $row->name, 'orders' => (int) $row->orders, 'gmv' => $this->amount($row->amount),
            ]),
        ];
    }

    private function amount(mixed $value): string
    {
        return (string) BigDecimal::of(is_numeric($value) ? (string) $value : '0')->toScale(4, RoundingMode::HalfUp);
    }
}
