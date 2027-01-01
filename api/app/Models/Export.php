<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Support\Facades\Storage;

class Export extends Model
{
    use Prunable;

    public const TYPES = ['stocks', 'orders', 'movements'];

    protected $fillable = ['user_id', 'type', 'status', 'path'];

    protected $attributes = ['status' => 'pending'];

    /** Berkas laporan dihapus setelah tujuh hari. */
    public function prunable(): Builder
    {
        return static::where('created_at', '<', now()->subDays(7));
    }

    protected function pruning(): void
    {
        if ($this->path !== null) {
            Storage::delete($this->path);
        }
    }
}
