<?php

namespace App\Services;

use App\Enums\EscrowStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MarketplaceAnalyticsDetails
{
    public const TIMEZONE = 'Asia/Tashkent';

    private const SEASONS = [
        'winter' => '12, 1, 2',
        'spring' => '3, 4, 5',
        'summer' => '6, 7, 8',
        'autumn' => '9, 10, 11',
    ];

    /** @return array<string, mixed> */
    public function report(CarbonImmutable $from, CarbonImmutable $to, string $currency, string $view, int $page): array
    {
        if ($from->greaterThan($to) || $from->diffInDays($to) > 366) {
            throw ValidationException::withMessages(['to' => 'Hisobot davri 366 kundan oshmasligi kerak.']);
        }

        $range = [$from->startOfDay()->utc(), $to->endOfDay()->utc()];
        $purchases = DB::table('orders as o')
            ->join('escrow_transactions as e', 'e.order_id', '=', 'o.id')
            ->whereNull('o.deleted_at')
            ->whereNull('e.deleted_at')
            ->whereIn('e.status', [EscrowStatus::Held->value, EscrowStatus::Released->value])
            ->whereNotNull('e.held_at')
            ->where('o.currency', $currency)
            ->whereBetween('o.created_at', $range);

        return [
            'currency' => $currency,
            'currencies' => DB::table('orders')->whereNotNull('total_amount')->distinct()->orderBy('currency')->pluck('currency')->push('UZS')->unique()->values(),
            ...($view === 'time'
                ? $this->timeReport($purchases, $range, $from, $to)
                : $this->categoryReport($purchases, $page)),
        ];
    }

    /**
     * @param  array{CarbonImmutable, CarbonImmutable}  $range
     * @return array<string, mixed>
     */
    private function timeReport(Builder $purchases, array $range, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $storeVisits = DB::table('marketplace_visit_hours');
        $visits = (clone $storeVisits)->whereBetween('bucket_at', $range)
            ->selectRaw('bucket_at AS bucket, COUNT(*) AS total')->groupBy('bucket_at')->get();
        $orders = $purchases
            ->selectRaw('SUBSTR(o.created_at, 1, 13) AS bucket, COUNT(*) AS total')->groupBy('bucket')->get();

        $hours = array_fill(0, 24, ['purchases' => 0, 'visits' => 0]);
        $weekdays = array_fill(0, 7, ['purchases' => 0, 'visits' => 0]);
        $days = [];
        for ($day = $from; $day->lessThanOrEqualTo($to); $day = $day->addDay()) {
            $days[$day->toDateString()] = 0;
        }

        foreach ($orders as $row) {
            $time = CarbonImmutable::parse($row->bucket.':00:00', 'UTC')->setTimezone(self::TIMEZONE);
            $hours[$time->hour]['purchases'] += (int) $row->total;
            $weekdays[$time->dayOfWeekIso - 1]['purchases'] += (int) $row->total;
            $days[$time->toDateString()] += (int) $row->total;
        }
        foreach ($visits as $row) {
            $time = CarbonImmutable::parse($row->bucket, 'UTC')->setTimezone(self::TIMEZONE);
            $hours[$time->hour]['visits'] = ($hours[$time->hour]['visits'] ?? 0) + (int) $row->total;
            $weekday = $time->dayOfWeekIso - 1;
            $weekdays[$weekday]['visits'] = ($weekdays[$weekday]['visits'] ?? 0) + (int) $row->total;
        }

        $trackingStart = $storeVisits->min('bucket_at');

        return [
            'hours' => $hours,
            'weekdays' => $weekdays,
            'days' => $days,
            'tracking_since' => $trackingStart
                ? CarbonImmutable::parse($trackingStart, 'UTC')->setTimezone(self::TIMEZONE)->toDateString()
                : null,
        ];
    }

    /** @return array<string, mixed> */
    private function categoryReport(Builder $purchases, int $page): array
    {
        $items = $purchases->join('order_items as i', 'i.order_id', '=', 'o.id')
            ->leftJoin('product_skus as s', 's.id', '=', 'i.product_sku_id')
            ->leftJoin('products as p', 'p.id', '=', 's.product_id')
            ->whereNull('i.deleted_at');
        $category = "COALESCE(i.category, p.category, 'RFQ')";
        $productCategory = "COALESCE(p.category, i.category, 'RFQ')";
        $product = 'COALESCE(p.title, i.title)';
        $categories = (clone $items)
            ->selectRaw("$category AS name, SUM(i.quantity) AS units, COUNT(DISTINCT o.id) AS orders")
            ->groupByRaw($category)->orderByDesc('units')->orderBy('name')->get()
            ->map(fn ($row) => ['name' => $row->name, 'units' => (int) $row->units, 'orders' => (int) $row->orders]);

        $products = $items->selectRaw("s.product_id, $product AS name, $productCategory AS category, SUM(i.quantity) AS units, COUNT(DISTINCT o.id) AS orders")
            ->groupBy('s.product_id')->groupByRaw("$product, $productCategory")
            ->orderByDesc('units')->orderBy('name')->orderBy('category')->orderBy('s.product_id');
        // Marketplace timestamps are written in UTC. Tashkent uses UTC+05:00 for the supported sales history.
        $month = match (DB::connection()->getDriverName()) {
            'sqlite' => "CAST(strftime('%m', o.created_at, '+5 hours') AS INTEGER)",
            'pgsql' => "EXTRACT(MONTH FROM o.created_at + INTERVAL '5 hours')",
            'sqlsrv' => 'MONTH(DATEADD(hour, 5, o.created_at))',
            default => 'MONTH(DATE_ADD(o.created_at, INTERVAL 5 HOUR))',
        };
        foreach (self::SEASONS as $season => $months) {
            $products->selectRaw("SUM(CASE WHEN $month IN ($months) THEN i.quantity ELSE 0 END) AS $season");
        }

        return [
            'categories' => $categories,
            'products' => $products->paginate(12, pageName: 'product_page', page: $page)
                ->through(fn ($row) => [
                    'key' => json_encode([$row->product_id, $row->name, $row->category], JSON_THROW_ON_ERROR),
                    'name' => $row->name,
                    'category' => $row->category,
                    'units' => (int) $row->units,
                    'orders' => (int) $row->orders,
                    'seasons' => [
                        'winter' => (int) $row->winter,
                        'spring' => (int) $row->spring,
                        'summer' => (int) $row->summer,
                        'autumn' => (int) $row->autumn,
                    ],
                ]),
        ];
    }
}
