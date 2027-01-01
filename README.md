# Inventory & Order Management

[![Uji](https://github.com/miristicaaas/inventory-order-management/actions/workflows/uji.yml/badge.svg)](https://github.com/miristicaaas/inventory-order-management/actions/workflows/uji.yml)

Aplikasi web untuk mengelola stok di beberapa gudang dan memproses pesanan, dari draf sampai barang dikirim. Dibangun dengan Laravel (API), React + TypeScript, dan PostgreSQL.

*Multi-warehouse inventory and order management built with a Laravel API, React + TypeScript, and PostgreSQL. The interface and documentation are in Indonesian.*

![Dashboard](docs/gambar/dashboard.jpg)

> Semua nama, produk, dan angka pada gambar adalah data demo fiktif.

## Fitur

- **Stok per gudang** dengan jumlah fisik, jumlah yang dialokasikan, dan jumlah yang masih tersedia.
- **Alur pesanan**: draf, disetujui, dikirim, selesai, atau dibatalkan.
- **Stok tidak bisa minus**, termasuk saat banyak pesanan disetujui pada waktu yang sama.
- **Riwayat stok** yang hanya bisa ditambah, lengkap dengan petugas dan saldo setelah mutasi.
- **Tiga peran**: admin, petugas gudang, dan penjualan.
- **Dashboard** yang menonjolkan pekerjaan utama setiap peran, peringatan stok menipis, dan laporan CSV yang dibuat di latar belakang.
- **Etalase produk dengan foto.** Admin mengunggah JPG, PNG, atau WebP, lalu server mengecilkan dan menggambar ulang fotonya serta membuang metadatanya.

![Etalase produk](docs/gambar/etalase.jpg)

| Persetujuan ditolak karena stok kurang | Rincian stok produk |
|---|---|
| ![Pesanan](docs/gambar/pesanan.jpg) | ![Produk](docs/gambar/produk.jpg) |

## Menjalankan

Anda hanya memerlukan [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/miristicaaas/inventory-order-management.git
cd inventory-order-management
docker compose up --build
```

Buka <http://localhost:8080>, lalu masuk dengan salah satu akun demo. Kata sandi semuanya `Demo-12345`.

| Email | Peran | Yang bisa dilakukan |
|---|---|---|
| `admin@contoh.test` | Admin | Semua tindakan, termasuk mengelola produk dan menyetujui pesanan |
| `gudang@contoh.test` | Petugas gudang | Mencatat barang masuk, menyesuaikan stok, mengirim pesanan |
| `sales@contoh.test` | Penjualan | Membuat pesanan, serta mengubah dan membatalkan draf miliknya |

Untuk mengulang dari awal, jalankan `docker compose down --volumes`. Perintah ini menghapus seluruh data aplikasi.

## Cara menjaga stok tetap benar

Dua admin bisa menyetujui dua pesanan pada detik yang sama, padahal stok hanya cukup untuk satu. Aplikasi ini mencegahnya dengan tiga lapis:

1. **Kunci baris.** Baris stok dikunci dengan `SELECT ... FOR UPDATE` sebelum jumlahnya dibaca, sehingga permintaan kedua menunggu dan membaca angka terbaru.
2. **Urutan kunci tetap.** Baris selalu dikunci menurut `product_id`, agar dua pesanan dengan barang yang sama tidak saling menunggu (*deadlock*).
3. **Aturan di database.** `CHECK (reserved >= 0 AND on_hand >= reserved)` menolak stok minus walaupun ada kesalahan di kode aplikasi.

[`tests/pesanan-bersamaan.mjs`](tests/pesanan-bersamaan.mjs) membuktikannya lewat HTTP: 12 pesanan disetujui bersamaan dengan stok 5, lalu dipastikan tepat 5 berhasil dan 7 ditolak. Tes ini berjalan di setiap perubahan kode.

Alasan di balik keputusan lain ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md), dan daftar endpoint ada di [docs/openapi.yaml](docs/openapi.yaml).

## Struktur

```
api/     Laravel: aturan bisnis, database, antrean laporan, dan tes
web/     React + TypeScript: tampilan
docker/  Image dan konfigurasi Nginx
docs/    Arsitektur dan kontrak API
tests/   Tes seluruh sistem
```

## Pengembangan

Tanpa Docker, siapkan PHP 8.3 ke atas dengan `pdo_pgsql` dan `gd` (mendukung WebP), Composer, Node.js 24, dan PostgreSQL. Buat database `inventory` dan `inventory_test`, lalu:

```bash
# Terminal 1: API
cd api
composer install
cp .env.example .env          # isi DB_PASSWORD
php artisan key:generate
php artisan migrate --seed
php artisan serve

# Terminal 2: worker laporan
cd api && php artisan queue:work

# Terminal 3: tampilan di http://localhost:5173
cd web && npm install && npm run dev
```

| Pemeriksaan | Perintah |
|---|---|
| Tes API (memakai PostgreSQL) | `cd api && php artisan test` |
| Gaya kode PHP | `cd api && vendor/bin/pint --test` |
| Tes dan tipe tampilan | `cd web && npm test && npm run build` |
| Pesanan bersamaan (Docker harus berjalan) | `node tests/pesanan-bersamaan.mjs` |
| Alur lengkap di Chrome (Docker harus berjalan) | `cd tests && npm install --no-save playwright-core@1 && node alur-browser.mjs` |

## Memakai untuk data sungguhan

Pengaturan bawaan ditujukan untuk percobaan di komputer sendiri. Sebelum dipakai sungguhan, buat berkas `.env` di folder utama:

```ini
APP_ENV=production
APP_URL=https://alamat-anda
DB_PASSWORD=kata-sandi-acak-yang-panjang
DEMO_DATA=false
SESSION_SECURE_COOKIE=true
```

Mulai dari volume kosong, pasang HTTPS di depan aplikasi, lalu buat akun pertama dan gudang:

```bash
docker compose exec api php artisan app:create-user anda@perusahaan.id "Nama Anda" admin
docker compose exec api php artisan app:create-warehouse GD-01 "Gudang Utama"
```

## Batasan saat ini

- Akun dan gudang ditambahkan lewat perintah, belum lewat tampilan.
- Belum ada retur barang, pemindahan antar gudang, dan pembayaran.
- Satu pesanan hanya bisa diambil dari satu gudang.

## Lisensi

[MIT](LICENSE). Huruf Archivo Black dan DM Sans memakai SIL Open Font License; salinannya ada di `web/src/fonts`. Foto demo karya Evan-Amos berstatus domain publik atau CC0, dan [sumbernya dicantumkan](api/database/seeders/photos/SUMBER.md).
