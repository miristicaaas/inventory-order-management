<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table): void {
            $table->id();
            $table->string('sku', 40)->unique();
            $table->string('name', 150);
            $table->string('unit', 20);
            $table->unsignedBigInteger('price'); // Rupiah utuh, tanpa pecahan.
            $table->unsignedInteger('reorder_level')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_price_check CHECK (price >= 0 AND reorder_level >= 0)');

        Schema::create('warehouses', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 20)->unique();
            $table->string('name', 100);
            $table->timestamps();
        });

        Schema::create('stocks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->integer('on_hand')->default(0);  // Jumlah fisik di gudang.
            $table->integer('reserved')->default(0); // Sudah dijanjikan ke pesanan yang disetujui.
            $table->timestamps();
            $table->unique(['warehouse_id', 'product_id']);
        });
        // Pertahanan terakhir: database menolak stok minus walau ada kesalahan di kode aplikasi.
        DB::statement('ALTER TABLE stocks ADD CONSTRAINT stocks_never_negative CHECK (reserved >= 0 AND on_hand >= reserved)');
    }

    public function down(): void
    {
        foreach (['stocks', 'warehouses', 'products'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
