<?php

namespace App\Jobs;

use App\Models\Export;
use App\Models\Order;
use App\Models\Stock;
use App\Models\StockMovement;
use App\Support\Csv;
use Carbon\CarbonInterface;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;

class GenerateExport implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 10;

    public function __construct(public readonly Export $export) {}

    public function handle(): void
    {
        $stream = tmpfile();
        fwrite($stream, "\xEF\xBB\xBF"); // BOM agar Excel membaca huruf UTF-8 dengan benar.

        match ($this->export->type) {
            'stocks' => $this->stocks($stream),
            'orders' => $this->orders($stream),
            'movements' => $this->movements($stream),
        };

        rewind($stream);
        $path = "exports/{$this->export->id}.csv";
        Storage::put($path, $stream);
        if (is_resource($stream)) {
            fclose($stream);
        }
        $this->export->update(['status' => 'ready', 'path' => $path]);
    }

    public function failed(?Throwable $exception): void
    {
        $this->export->update(['status' => 'failed']);
    }

    /** @param resource $stream */
    private function stocks($stream): void
    {
        Csv::write($stream, ['SKU', 'Produk', 'Gudang', 'Fisik', 'Dialokasikan', 'Tersedia', 'Satuan']);
        foreach (Stock::query()->with(['product', 'warehouse'])->lazyById(500) as $stock) {
            Csv::write($stream, [
                $stock->product->sku, $stock->product->name, $stock->warehouse->name,
                $stock->on_hand, $stock->reserved, $stock->available(), $stock->product->unit,
            ]);
        }
    }

    /** @param resource $stream */
    private function orders($stream): void
    {
        Csv::write($stream, ['Nomor', 'Tanggal', 'Pelanggan', 'Gudang', 'Status', 'Total (Rp)', 'Dibuat oleh']);
        foreach (Order::query()->with(['warehouse', 'creator'])->lazyById(500) as $order) {
            Csv::write($stream, [
                $order->number, $this->time($order->created_at), $order->customer_name,
                $order->warehouse->name, $order->status->label(), $order->total, $order->creator->name,
            ]);
        }
    }

    /** @param resource $stream */
    private function movements($stream): void
    {
        Csv::write($stream, ['Waktu', 'SKU', 'Produk', 'Gudang', 'Jenis', 'Jumlah', 'Saldo', 'Pesanan', 'Petugas', 'Catatan']);
        foreach (StockMovement::query()->with(['product', 'warehouse', 'order', 'user'])->lazyById(500) as $movement) {
            Csv::write($stream, [
                $this->time($movement->created_at), $movement->product->sku, $movement->product->name, $movement->warehouse->name,
                ['receipt' => 'Barang masuk', 'adjustment' => 'Penyesuaian', 'shipment' => 'Pengiriman'][$movement->type->value],
                $movement->quantity, $movement->balance_after, $movement->order?->number, $movement->user->name, $movement->note,
            ]);
        }
    }

    private function time(CarbonInterface $time): string
    {
        return $time->copy()->setTimezone(config('app.business_timezone'))->format('Y-m-d H:i');
    }
}
