<?php

namespace Database\Seeders;

use App\Enums\OrderAction;
use App\Enums\Role;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\OrderService;
use App\Services\ProductPhotoService;
use App\Services\StockService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Data demo FIKTIF. Dibuat lewat layanan yang sama dengan aplikasi agar stok dan riwayatnya konsisten. Sumber foto ada di photos/SUMBER.md. */
class DatabaseSeeder extends Seeder
{
    private const PRODUCTS = [
        ['BUAH-LMN-1KG', 'Lemon 1 kg', 'pak', 42000, 20, 90, 'lemon'],
        ['BUAH-NPS-1KG', 'Jeruk Nipis 1 kg', 'pak', 28000, 20, 85, 'jeruk-nipis'],
        ['BUAH-GPF-1KG', 'Grapefruit Merah 1 kg', 'pak', 68000, 25, 32, 'grapefruit'],
        ['BUAH-APL-1KG', 'Apel Merah 1 kg', 'pak', 45000, 25, 110, 'apel'],
        ['BUAH-PSK-1KG', 'Persik 1 kg', 'pak', 89000, 20, 34, 'persik'],
        ['BUAH-BLU-125', 'Blueberry 125 g', 'kotak', 39000, 40, 38, 'blueberry'],
        ['KOPI-ARB-250', 'Biji Kopi Arabika 250 g', 'pak', 78000, 40, 180, 'biji-kopi'],
        ['TELR-AYM-10', 'Telur Ayam isi 10', 'kotak', 29500, 40, 150, 'telur'],
        ['ROTI-BGL-06', 'Bagel Polos isi 6', 'pak', 54000, 20, 75, 'bagel'],
        ['ROTI-DNT-06', 'Donat Glaze isi 6', 'kotak', 60000, 20, 80, 'donat'],
        ['KUE-CKS-12', 'Cookies Cokelat isi 12', 'kotak', 48000, 30, 120, 'cookies'],
        ['KUE-PCR-01', 'Pai Ceri', 'loyang', 135000, 15, 14, 'pai-ceri'],
    ];

    private const CUSTOMERS = ['Kedai Senja', 'Warung Pojok Rasa', 'Kopi Tepi Kali', 'Dapur Rantau', 'Toko Makmur Contoh', 'Kafe Halaman'];

    public function run(StockService $stock, OrderService $orders, ProductPhotoService $photos): void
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

        DB::transaction(function () use ($stock, $orders, $photos): void {
            $admin = $this->user('Admin Demo', 'admin@contoh.test', Role::Admin);
            $keeper = $this->user('Petugas Gudang Demo', 'gudang@contoh.test', Role::Warehouse);
            $sales = $this->user('Penjualan Demo', 'sales@contoh.test', Role::Sales);
            $main = Warehouse::create(['code' => 'GD-01', 'name' => 'Gudang Utama']);
            $branch = Warehouse::create(['code' => 'GD-02', 'name' => 'Gudang Cabang']);

            $ids = [];
            foreach (self::PRODUCTS as [$sku, $name, $unit, $price, $reorder, $quantity, $photo]) {
                $product = Product::create(['sku' => $sku, 'name' => $name, 'unit' => $unit, 'price' => $price, 'reorder_level' => $reorder]);
                $photos->replace($product, __DIR__."/photos/{$photo}.webp");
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
