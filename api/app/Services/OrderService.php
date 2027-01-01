<?php

namespace App\Services;

use App\Enums\OrderAction;
use App\Enums\OrderStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class OrderService
{
    public function __construct(private readonly StockService $stock) {}

    /** @param array{customer_name: string, warehouse_id: int, note?: ?string, items: list<array{product_id: int, quantity: int}>} $data */
    public function create(array $data, User $user): Order
    {
        return DB::transaction(function () use ($data, $user): Order {
            $id = (int) DB::scalar("SELECT nextval(pg_get_serial_sequence('orders', 'id'))");
            $order = Order::create([
                'id' => $id,
                'number' => sprintf('SO-%s-%05d', now(config('app.business_timezone'))->format('Y'), $id),
                'customer_name' => $data['customer_name'],
                'warehouse_id' => $data['warehouse_id'],
                'note' => $data['note'] ?? null,
                'created_by' => $user->id,
            ]);
            $this->replaceItems($order, $data['items']);
            $order->histories()->create(['user_id' => $user->id, 'from_status' => null, 'to_status' => OrderStatus::Draft]);

            return $order;
        });
    }

    public function update(Order $order, array $data): Order
    {
        return DB::transaction(function () use ($order, $data): Order {
            $order = $this->lock($order);
            if ($order->status !== OrderStatus::Draft) {
                throw new BusinessRuleException('Hanya pesanan berstatus draf yang bisa diubah.');
            }
            $order->update([
                'customer_name' => $data['customer_name'],
                'warehouse_id' => $data['warehouse_id'],
                'note' => $data['note'] ?? null,
            ]);
            $order->items()->delete();
            $this->replaceItems($order, $data['items']);

            return $order;
        });
    }

    public function transition(Order $order, OrderAction $action, User $user): Order
    {
        return DB::transaction(function () use ($order, $action, $user): Order {
            // Status dan izin diperiksa setelah baris dikunci, sehingga klik ganda tidak diproses dua kali
            // dan keputusan tidak pernah memakai status yang sudah basi.
            $order = $this->lock($order);
            Gate::forUser($user)->authorize('transition', [$order, $action]);
            $from = $order->status;
            $to = $action->target();

            if (! $from->canBecome($to)) {
                throw new BusinessRuleException("Pesanan berstatus {$from->label()} tidak bisa diubah menjadi {$to->label()}.");
            }
            $order->load('items.product');

            match ($action) {
                OrderAction::Approve => $this->stock->reserve($order),
                OrderAction::Ship => $this->stock->ship($order, $user),
                OrderAction::Cancel => $from === OrderStatus::Approved ? $this->stock->release($order) : null,
                OrderAction::Complete => null,
            };

            $order->update(['status' => $to, 'shipped_at' => $to === OrderStatus::Shipped ? now() : $order->shipped_at]);
            $order->histories()->create(['user_id' => $user->id, 'from_status' => $from, 'to_status' => $to]);

            return $order;
        });
    }

    private function lock(Order $order): Order
    {
        return Order::query()->lockForUpdate()->findOrFail($order->id);
    }

    /** Harga selalu diambil dari database, bukan dari kiriman browser. */
    private function replaceItems(Order $order, array $items): void
    {
        $products = Product::query()->whereKey(array_column($items, 'product_id'))->where('is_active', true)->get()->keyBy('id');
        $total = 0;

        foreach ($items as $item) {
            $product = $products->get($item['product_id'])
                ?? throw new BusinessRuleException('Salah satu produk sudah tidak aktif. Muat ulang daftar produk.');
            $order->items()->create([
                'product_id' => $product->id,
                'quantity' => $item['quantity'],
                'unit_price' => $product->price,
            ]);
            $total += $product->price * $item['quantity'];
        }
        $order->update(['total' => $total]);
    }
}
