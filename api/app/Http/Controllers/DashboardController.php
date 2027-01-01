<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Http\Resources\ProductResource;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    private const DAYS = 14;

    public function __invoke(): JsonResponse
    {
        $counts = Order::query()->toBase()->select('status', DB::raw('COUNT(*) AS total'))->groupBy('status')->pluck('total', 'status');
        $lowStock = Product::query()->withStockTotals()->lowStock();

        return response()->json([
            'active_products' => Product::query()->where('is_active', true)->count(),
            'low_stock_count' => (clone $lowStock)->count(),
            'low_stock' => ProductResource::collection($lowStock->orderByRaw('COALESCE(stock_totals.available, 0)')->orderBy('products.name')->limit(6)->get()),
            'stock_value' => (int) DB::scalar('SELECT COALESCE(SUM(s.on_hand * p.price), 0) FROM stocks s JOIN products p ON p.id = s.product_id'),
            'orders_by_status' => collect(OrderStatus::cases())->mapWithKeys(fn ($status) => [$status->value => (int) ($counts[$status->value] ?? 0)]),
            'shipped_per_day' => $this->shippedPerDay(),
        ]);
    }

    /** Hari tanpa pengiriman tetap muncul dengan nilai nol agar grafiknya jujur. */
    private function shippedPerDay(): array
    {
        $zone = config('app.business_timezone');
        $today = now($zone)->toDateString();

        $rows = DB::select(
            "SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COUNT(o.id)::int AS orders, COALESCE(SUM(o.total), 0)::bigint AS total
             FROM generate_series(?::date - ?::int, ?::date, interval '1 day') AS d(day)
             LEFT JOIN orders o ON (o.shipped_at AT TIME ZONE 'UTC' AT TIME ZONE ?)::date = d.day::date
             GROUP BY d.day ORDER BY d.day",
            [$today, self::DAYS - 1, $today, $zone]
        );

        return array_map(fn ($row) => ['date' => $row->date, 'orders' => (int) $row->orders, 'total' => (int) $row->total], $rows);
    }
}
