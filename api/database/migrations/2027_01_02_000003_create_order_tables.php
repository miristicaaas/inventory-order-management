<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table): void {
            $table->id();
            $table->string('number', 30)->unique();
            $table->string('customer_name', 150);
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('status', 20)->default('draft');
            $table->unsignedBigInteger('total')->default(0);
            $table->text('note')->nullable();
            $table->timestamp('shipped_at')->nullable()->index();
            $table->timestamps();
            $table->index(['status', 'id']);
        });
        DB::statement("ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('draft', 'approved', 'shipped', 'completed', 'cancelled'))");

        Schema::create('order_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_price'); // Disalin dari produk agar pesanan lama tidak berubah.
            $table->unique(['order_id', 'product_id']);
        });
        DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_quantity_check CHECK (quantity > 0)');

        Schema::create('order_histories', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('stock_movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained()->restrictOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('type', 20);
            $table->integer('quantity');      // Positif = masuk, negatif = keluar.
            $table->integer('balance_after'); // Jumlah fisik setelah mutasi.
            $table->string('note', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['product_id', 'id']);
        });
        DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_check CHECK (quantity <> 0 AND balance_after >= 0)');

        Schema::create('exports', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('status', 20)->default('pending');
            $table->string('path')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['exports', 'stock_movements', 'order_histories', 'order_items', 'orders'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
