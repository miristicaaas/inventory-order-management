<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductPhotoController;
use App\Http\Controllers\StockController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function (): void {
    Route::get('session', [AuthController::class, 'show']);
    Route::post('login', [AuthController::class, 'login']);

    Route::middleware(['auth', 'active'])->group(function (): void {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('dashboard', DashboardController::class);

        Route::get('products', [ProductController::class, 'index']);
        Route::get('products/{product}', [ProductController::class, 'show'])->whereNumber('product');
        Route::get('products/{product}/photo', [ProductPhotoController::class, 'show'])->whereNumber('product');
        Route::middleware('role:admin')->group(function (): void {
            Route::post('products', [ProductController::class, 'store']);
            Route::put('products/{product}', [ProductController::class, 'update'])->whereNumber('product');
            Route::post('products/{product}/photo', [ProductPhotoController::class, 'store'])->whereNumber('product');
        });

        Route::get('warehouses', [StockController::class, 'warehouses']);
        Route::get('stocks', [StockController::class, 'index']);
        Route::get('stock-movements', [StockController::class, 'movements']);
        Route::middleware('role:admin,warehouse')->group(function (): void {
            Route::post('stock-receipts', [StockController::class, 'receive']);
            Route::post('stock-adjustments', [StockController::class, 'adjust']);
        });

        Route::get('orders', [OrderController::class, 'index']);
        Route::get('orders/{order}', [OrderController::class, 'show'])->whereNumber('order');
        Route::post('orders', [OrderController::class, 'store'])->middleware('role:admin,sales');
        Route::put('orders/{order}', [OrderController::class, 'update'])->whereNumber('order');
        Route::post('orders/{order}/{action}', [OrderController::class, 'transition'])
            ->whereNumber('order')
            ->whereIn('action', ['approve', 'ship', 'complete', 'cancel']);

        Route::get('exports', [ExportController::class, 'index']);
        Route::post('exports', [ExportController::class, 'store'])->middleware('throttle:10,1');
        Route::get('exports/{export}/download', [ExportController::class, 'download'])->whereNumber('export');
    });
});
