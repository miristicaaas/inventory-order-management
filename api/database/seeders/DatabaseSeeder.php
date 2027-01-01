<?php

namespace Database\Seeders;

use App\Enums\OrderAction;
use App\Enums\Role;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\OrderService;
use App\Services\StockService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Data demo FIKTIF. Dibuat lewat layanan yang sama dengan aplikasi agar stok dan riwayatnya konsisten. */
class DatabaseSeeder extends Seeder
{
    private const PRODUCTS = [
        ['KOPI-ARB-250', 'Kopi Arabika Bubuk 250 g', 'pak', 48000, 40, 180],
        ['KOPI-RBS-250', 'Kopi Robusta Bubuk 250 g', 'pak', 36000, 40, 150],
        ['TEH-MLT-050', 'Teh Melati Celup isi 50', 'kotak', 18500, 30, 32],
        ['GULA-AREN-500', 'Gula Aren Semut 500 g', 'pak', 27500, 25, 120],
        ['SUSU-UHT-1L', 'Susu UHT Plain 1 L', 'kotak', 19800, 60, 90],
        ['SRP-VNL-750', 'Sirup Vanila 750 ml', 'botol', 72000, 15, 44],
        ['SRP-KRM-750', 'Sirup Karamel 750 ml', 'botol', 74000, 15, 18],
        ['CUP-PLS-16', 'Gelas Plastik 16 oz isi 50', 'slof', 24500, 50, 260],
        ['CUP-KTS-08', 'Gelas Kertas 8 oz isi 50', 'slof', 31000, 50, 210],
        ['TTP-DOM-95', 'Tutup Gelas Dome 95 mm isi 50', 'slof', 16000, 70, 55],
        ['SDT-KTS-100', 'Sedotan Kertas isi 100', 'pak', 14500, 30, 140],
        ['FLT-V60-02', 'Kertas Saring V60 isi 100', 'pak', 52000, 45, 38],
    ];

    private const CUSTOMERS = ['Kedai Senja', 'Warung Pojok Rasa', 'Kopi Tepi Kali', 'Dapur Rantau', 'Toko Makmur Contoh', 'Kafe Halaman'];

    public function run(StockService $stock, OrderService $orders): void
    {
        if (app()->isProduction()) {
            $this->command->error('Data demo tidak diisi di server produksi.');

            return;
        }
        if (User::query()->exists()) {
            $this->command->info('Database sudah berisi data, jadi data demo dilewati.');

            return;
        }
        mt_srand(2027); // Hasil selalu sama di setiap pemasangan.

        DB::transaction(function () use ($stock, $orders): void {
            $admin = $this->user('Admin Demo', 'admin@contoh.test', Role::Admin);
            $keeper = $this->user('Petugas Gudang Demo', 'gudang@contoh.test', Role::Warehouse);
            $sales = $this->user('Penjualan Demo', 'sales@contoh.test', Role::Sales);
            $main = Warehouse::create(['code' => 'GD-01', 'name' => 'Gudang Utama']);
            $branch = Warehouse::create(['code' => 'GD-02', 'name' => 'Gudang Cabang']);

            $ids = [];
            foreach (self::PRODUCTS as [$sku, $name, $unit, $price, $reorder, $quantity]) {
                $product = Product::create(['sku' => $sku, 'name' => $name, 'unit' => $unit, 'price' => $price, 'reorder_level' => $reorder]);
                $stock->receive($product->id, $main->id, $quantity, $keeper, 'Stok awal');
                $stock->receive($product->id, $branch->id, max(4, intdiv($quantity, 5)), $keeper, 'Stok awal');
                $ids[] = $product->id;
            }

            DB::table('stock_movements')->update(['created_at' => now()->subDays(15)]);

            // 18 pesanan dalam 14 hari terakhir: sebagian besar selesai, sisanya masih berjalan.
            for ($i = 0; $i < 18; $i++) {
                $items = [];
                foreach ((array) array_rand(array_flip($ids), mt_rand(2, 4)) as $id) {
                    $items[] = ['product_id' => $id, 'quantity' => mt_rand(1, 6)];
                }
                $order = $orders->create([
                    'customer_name' => self::CUSTOMERS[$i % count(self::CUSTOMERS)],
                    'warehouse_id' => $main->id,
                    'items' => $items,
                ], $sales);

                $steps = match (true) {
                    $i < 12 => [OrderAction::Approve, OrderAction::Ship, OrderAction::Complete],
                    $i === 12 => [OrderAction::Cancel],
                    $i < 15 => [OrderAction::Approve, OrderAction::Ship],
                    $i === 15 => [OrderAction::Approve],
                    default => [],
                };
                foreach ($steps as $step) {
                    $order = $orders->transition($order, $step, $step === OrderAction::Ship ? $keeper : $admin);
                }
                $this->backdate($order, max(0, 13 - (int) floor($i * 0.8)));
            }
        });
        $this->command->info('Data demo siap. Masuk dengan admin@contoh.test, gudang@contoh.test, atau sales@contoh.test.');
    }

    private function user(string $name, string $email, Role $role): User
    {
        return User::create(['name' => $name, 'email' => $email, 'role' => $role, 'password' => 'Demo-12345']);
    }

    private function backdate(Order $order, int $days): void
    {
        $at = now()->subDays($days);
        DB::table('orders')->where('id', $order->id)->update([
            'created_at' => $at,
            'shipped_at' => $order->shipped_at === null ? null : $at,
        ]);
        DB::table('order_histories')->where('order_id', $order->id)->update(['created_at' => $at]);
        DB::table('stock_movements')->where('order_id', $order->id)->update(['created_at' => $at]);
    }
}
