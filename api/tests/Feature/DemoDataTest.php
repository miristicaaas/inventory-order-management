<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DemoDataTest extends TestCase
{
    public function test_demo_stock_matches_its_own_history(): void
    {
        Storage::fake();
        $this->seed();
        Product::query()->get()->each(fn (Product $product) => Storage::assertExists($product->photo_path));
        $this->assertSame(18, Order::query()->count());

        // Saldo fisik harus sama dengan jumlah seluruh mutasi, dan alokasi sama dengan pesanan disetujui.
        $this->assertSame([], DB::select('
            SELECT s.id FROM stocks s
            WHERE s.on_hand <> (SELECT COALESCE(SUM(m.quantity), 0) FROM stock_movements m
                                WHERE m.product_id = s.product_id AND m.warehouse_id = s.warehouse_id)
               OR s.reserved <> (SELECT COALESCE(SUM(i.quantity), 0) FROM order_items i JOIN orders o ON o.id = i.order_id
                                 WHERE i.product_id = s.product_id AND o.warehouse_id = s.warehouse_id AND o.status = \'approved\')
        '));

        $this->seed(); // Dijalankan ulang tidak menggandakan data.
        $this->assertSame(18, Order::query()->count());
    }
}
