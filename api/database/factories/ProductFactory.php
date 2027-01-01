<?php

namespace Database\Factories;

use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    public function definition(): array
    {
        return [
            'sku' => fake()->unique()->bothify('UJI-####'),
            'name' => 'Produk '.fake()->unique()->numberBetween(1, 99999),
            'unit' => 'pcs',
            'price' => 10000,
            'reorder_level' => 0,
            'is_active' => true,
        ];
    }
}
