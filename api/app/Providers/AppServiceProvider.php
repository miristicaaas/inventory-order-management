<?php

namespace App\Providers;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Gagal lebih awal di luar produksi: lazy loading, atribut tak dikenal, dan isian yang terbuang.
        Model::shouldBeStrict(! $this->app->isProduction());
    }
}
