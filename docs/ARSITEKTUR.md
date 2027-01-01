# Arsitektur

Dokumen ini menjelaskan keputusan teknis di proyek ini beserta alasannya.

## Gambaran umum

```mermaid
flowchart LR
    B[Browser: React] -->|/| N[Nginx]
    N -->|/api| A[Laravel API]
    A --> D[(PostgreSQL)]
    A -->|tugas laporan| D
    W[Worker antrean] --> D
    W --> F[Berkas CSV]
    A --> F
```

Tampilan dan API dilayani dari alamat yang sama. Karena itu aplikasi tidak memerlukan CORS dan tidak perlu menyimpan token di browser.

## Stok: fisik, dialokasikan, tersedia

Tabel `stocks` menyimpan satu baris untuk setiap pasangan produk dan gudang.

| Peristiwa | `on_hand` (fisik) | `reserved` (dialokasikan) | Masuk riwayat? |
|---|---|---|---|
| Barang masuk | + | | Ya |
| Penyesuaian | diganti hasil hitung | | Ya |
| Pesanan dibuat | | | Tidak |
| Pesanan disetujui | | + | Tidak |
| Pesanan disetujui lalu dibatalkan | | − | Tidak |
| Pesanan dikirim | − | − | Ya |

Jumlah tersedia dihitung dari `on_hand - reserved`. Pemisahan ini membuat barang yang sudah dijanjikan tidak terjual dua kali, sementara jumlah fisiknya tetap cocok dengan isi gudang.

Draf tidak mengurangi apa pun karena belum pasti jadi. Akibatnya, draf bisa gagal disetujui bila stok sudah terpakai pesanan lain, dan pesan kesalahannya menyebutkan barang yang kurang.

## Persetujuan yang terjadi bersamaan

Tanpa penguncian, urutan berikut membuat stok 1 terjual dua kali:

```mermaid
sequenceDiagram
    participant A as Pesanan A
    participant S as Stok (1)
    participant B as Pesanan B
    A->>S: baca, tersedia 1
    B->>S: baca, tersedia 1
    A->>S: alokasikan 1
    B->>S: alokasikan 1 (seharusnya ditolak)
```

`StockService` mengunci baris stok sebelum membacanya, jadi pesanan B menunggu sampai A selesai lalu membaca angka 0.

**Mengapa penguncian pesimistis, bukan optimistis?** Penguncian optimistis (kolom versi, lalu ulangi bila bentrok) cocok bila bentrokan jarang terjadi. Di sini beberapa pesanan wajar memperebutkan produk yang sama, dan transaksinya singkat. Menunggu sebentar lebih sederhana daripada mengulang.

**Mengapa urutan kunci penting?** Bila pesanan A mengunci produk 1 lalu 2, sedangkan B mengunci 2 lalu 1, keduanya bisa saling menunggu. Kunci selalu diambil menurut `product_id` sehingga hal itu tidak terjadi.

**Klik ganda.** Baris pesanan juga dikunci, kemudian status dan izinnya diperiksa. Permintaan kedua akan melihat status terbaru dan ditolak dengan kode 409.

## Aturan pesanan

Ada dua pertanyaan yang sengaja dipisah:

- **Apakah perubahan status ini masuk akal?** Dijawab `OrderStatus::canBecome()`.
- **Apakah orang ini boleh melakukannya?** Dijawab `OrderPolicy`.

API mengirim daftar `actions` pada setiap pesanan, dan tampilan hanya menggambar tombol dari daftar itu. Aturan izin jadi tidak perlu ditulis ulang di React. API tetap memeriksa izin pada setiap permintaan.

## Data yang tidak boleh berubah

- **Harga** disalin ke `order_items` saat pesanan disimpan, jadi kenaikan harga tidak mengubah pesanan lama. Harga yang dikirim browser diabaikan.
- **Riwayat stok** hanya bisa ditambah. Kesalahan diperbaiki dengan penyesuaian baru, sehingga jejaknya tetap ada.
- **Produk** tidak dihapus, melainkan dinonaktifkan, karena masih dirujuk oleh pesanan lama.
- **Uang** disimpan sebagai bilangan bulat rupiah agar tidak terkena galat pembulatan desimal.

## Keamanan

- Sesi memakai cookie `HttpOnly` dan terenkripsi, dengan perlindungan CSRF. Token tidak disimpan di `localStorage`, yang bisa dibaca skrip berbahaya.
- Login dibatasi lima kegagalan per email dan alamat IP setiap lima menit. Pesan kesalahannya sama untuk email yang tidak terdaftar, kata sandi salah, dan akun nonaktif.
- Akun yang dinonaktifkan langsung kehilangan akses pada permintaan berikutnya.
- Foto yang diunggah digambar ulang menjadi WebP oleh server. Langkah ini membuang metadata, misalnya lokasi GPS dari kamera HP, dan isi berbahaya yang disisipkan di berkas gambar. SVG ditolak karena bisa memuat skrip.
- Laporan hanya bisa diunduh pembuatnya.
- Teks yang diawali `=`, `+`, `-`, atau `@` diberi tanda petik di berkas CSV agar tidak dijalankan Excel sebagai rumus.
- Nginx mengirim Content Security Policy yang hanya mengizinkan skrip dari aplikasi sendiri.

## Tampilan

Antarmukanya hitam putih, dan warna datang dari foto produk. Foto berlatar putih menyatu dengan bidang abu-abu muda lewat `mix-blend-mode: multiply`, jadi tidak perlu dipotong menjadi transparan.

Huruf disimpan di dalam proyek, bukan diambil dari layanan luar, agar sesuai dengan Content Security Policy dan tetap berfungsi tanpa internet.

## Laporan lewat antrean

Laporan besar bisa memakan waktu lama, jadi API hanya mencatat permintaan dan menjawab `202 Accepted`. Worker membaca data secara bertahap dan menulis CSV ke berkas sementara, sehingga pemakaian memori tetap rendah. Antrean memakai tabel PostgreSQL. Redis baru diperlukan bila jumlah tugasnya jauh lebih besar.

## Pengujian

| Lapisan | Yang dibuktikan |
|---|---|
| PHPUnit dengan PostgreSQL | Aturan stok, alur pesanan, izin setiap peran, validasi, unggah foto, laporan |
| Vitest | Pesan kesalahan, token CSRF, tombol sesuai izin, foto dan penanda stok, perpindahan layar saat masuk dan keluar |
| Docker + HTTP | Persetujuan bersamaan, pengiriman ganda, worker laporan |
| Docker + Chrome | Alur dari membuat pesanan sampai mengunduh laporan, termasuk di layar HP |

Tes API memakai PostgreSQL, bukan SQLite, karena `CHECK`, `ILIKE`, dan `FOR UPDATE` ikut diuji.
