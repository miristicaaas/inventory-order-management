<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Setiap foto digambar ulang menjadi WebP. Selain memperkecil ukuran, langkah ini membuang
 * metadata (misalnya lokasi GPS dari kamera HP) dan isi berbahaya yang disisipkan di berkas gambar.
 */
class ProductPhotoService
{
    private const MAX_SIDE = 1200;

    public function replace(Product $product, string $file): void
    {
        $path = 'product-photos/'.Str::uuid().'.webp'; // Nama baru tiap kali, sehingga cache browser ikut berganti.
        Storage::put($path, $this->toWebp($file));
        $old = $product->photo_path;
        $product->update(['photo_path' => $path]);

        if ($old !== null) {
            Storage::delete($old);
        }
    }

    private function toWebp(string $file): string
    {
        $source = @imagecreatefromstring((string) file_get_contents($file));
        if ($source === false) {
            throw ValidationException::withMessages(['photo' => 'Foto tidak bisa dibaca. Simpan ulang sebagai JPG atau PNG, lalu coba lagi.']);
        }
        $scale = min(1, self::MAX_SIDE / max(imagesx($source), imagesy($source)));
        $width = max(1, (int) round(imagesx($source) * $scale));
        $height = max(1, (int) round(imagesy($source) * $scale));

        $canvas = imagecreatetruecolor($width, $height);
        imagefill($canvas, 0, 0, (int) imagecolorallocate($canvas, 255, 255, 255)); // Latar transparan menjadi putih.
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $width, $height, imagesx($source), imagesy($source));

        ob_start();
        imagewebp($canvas, null, 86);

        return (string) ob_get_clean();
    }
}
