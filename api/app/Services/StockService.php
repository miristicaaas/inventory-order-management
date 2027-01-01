<?php

namespace App\Services;

use App\Enums\MovementType;
use App\Exceptions\BusinessRuleException;
use App\Models\Order;
use App\Models\Stock;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Satu-satunya tempat yang boleh mengubah tabel stocks.
 *
 * Setiap perubahan mengunci baris stok (SELECT ... FOR UPDATE) sebelum membaca jumlahnya,
 * sehingga dua permintaan bersamaan tidak bisa memakai sisa stok yang sama.
 */
class StockService
{
    public function receive(int $productId, int $warehouseId, int $quantity, User $user, ?string $note): StockMovement
    {
        return DB::transaction(function () use ($productId, $warehouseId, $quantity, $user, $note): StockMovement {
            $stock = $this->lockOrCreate($productId, $warehouseId);
            $stock->update(['on_hand' => $stock->on_hand + $quantity]);

            return $this->record($stock, MovementType::Receipt, $quantity, $user, $note);
        });
    }

    /** Menyamakan catatan dengan hasil hitung fisik di gudang. */
    public function adjust(int $productId, int $warehouseId, int $counted, User $user, string $note): StockMovement
    {
        return DB::transaction(function () use ($productId, $warehouseId, $counted, $user, $note): StockMovement {
            $stock = $this->lockOrCreate($productId, $warehouseId);
            $difference = $counted - $stock->on_hand;

            if ($difference === 0) {
                throw new BusinessRuleException('Jumlah hitungan sama dengan catatan, jadi tidak ada yang perlu disesuaikan.');
            }
            if ($counted < $stock->reserved) {
                throw new BusinessRuleException("Jumlah tidak boleh di bawah {$stock->reserved} karena sudah dialokasikan ke pesanan. Batalkan pesanannya lebih dulu.");
            }
            $stock->update(['on_hand' => $counted]);

            return $this->record($stock, MovementType::Adjustment, $difference, $user, $note);
        });
    }

    /** Dipanggil saat pesanan disetujui: menjanjikan stok tanpa mengurangi jumlah fisik. */
    public function reserve(Order $order): void
    {
        $stocks = $this->lockForOrder($order);
        $shortages = [];

        foreach ($order->items as $item) {
            $available = $stocks->get($item->product_id)?->available() ?? 0;
            if ($available < $item->quantity) {
                $shortages[] = [
                    'product_id' => $item->product_id,
                    'sku' => $item->product->sku,
                    'name' => $item->product->name,
                    'requested' => $item->quantity,
                    'available' => $available,
                ];
            }
        }
        if ($shortages !== []) {
            throw new BusinessRuleException('Stok tidak mencukupi untuk menyetujui pesanan ini.', $shortages);
        }
        foreach ($order->items as $item) {
            $stock = $stocks->get($item->product_id);
            $stock->update(['reserved' => $stock->reserved + $item->quantity]);
        }
    }

    /** Dipanggil saat pesanan yang sudah disetujui dibatalkan. */
    public function release(Order $order): void
    {
        $stocks = $this->lockForOrder($order);

        foreach ($order->items as $item) {
            $stock = $stocks->get($item->product_id);
            $stock->update(['reserved' => $stock->reserved - $item->quantity]);
        }
    }

    /** Dipanggil saat barang keluar: jumlah fisik dan alokasi berkurang bersama. */
    public function ship(Order $order, User $user): void
    {
        $stocks = $this->lockForOrder($order);

        foreach ($order->items as $item) {
            $stock = $stocks->get($item->product_id);
            $stock->update([
                'on_hand' => $stock->on_hand - $item->quantity,
                'reserved' => $stock->reserved - $item->quantity,
            ]);
            $this->record($stock, MovementType::Shipment, -$item->quantity, $user, null, $order->id);
        }
    }

    private function lockOrCreate(int $productId, int $warehouseId): Stock
    {
        $now = now();
        Stock::query()->insertOrIgnore([
            'product_id' => $productId, 'warehouse_id' => $warehouseId,
            'on_hand' => 0, 'reserved' => 0, 'created_at' => $now, 'updated_at' => $now,
        ]);

        return Stock::query()
            ->where(['product_id' => $productId, 'warehouse_id' => $warehouseId])
            ->lockForUpdate()
            ->firstOrFail();
    }

    /**
     * Baris selalu dikunci dengan urutan product_id yang sama. Tanpa urutan tetap, pesanan A (produk 1, 2)
     * dan pesanan B (produk 2, 1) bisa saling menunggu selamanya (deadlock).
     *
     * @return Collection<int, Stock>
     */
    private function lockForOrder(Order $order): Collection
    {
        return Stock::query()
            ->where('warehouse_id', $order->warehouse_id)
            ->whereIn('product_id', $order->items->pluck('product_id'))
            ->orderBy('product_id')
            ->lockForUpdate()
            ->get()
            ->keyBy('product_id');
    }

    private function record(Stock $stock, MovementType $type, int $quantity, User $user, ?string $note, ?int $orderId = null): StockMovement
    {
        return StockMovement::create([
            'product_id' => $stock->product_id,
            'warehouse_id' => $stock->warehouse_id,
            'order_id' => $orderId,
            'user_id' => $user->id,
            'type' => $type,
            'quantity' => $quantity,
            'balance_after' => $stock->on_hand,
            'note' => $note,
        ]);
    }
}
