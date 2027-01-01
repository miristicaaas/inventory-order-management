<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\ProductPhotoService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProductPhotoController extends Controller
{
    public function show(Product $product): StreamedResponse
    {
        abort_if($product->photo_path === null || ! Storage::exists($product->photo_path), 404);

        return Storage::response($product->photo_path, null, [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'private, max-age=31536000, immutable',
        ]);
    }

    public function store(Request $request, Product $product, ProductPhotoService $photos): ProductResource
    {
        $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:min_width=200,min_height=200,max_width=5000,max_height=5000'],
        ]);
        $photos->replace($product, $request->file('photo')->getRealPath());

        return new ProductResource(Product::query()->withStockTotals()->findOrFail($product->id));
    }
}
