<?php

return [
    'required' => ':Attribute wajib diisi.',
    'string' => ':Attribute harus berupa teks.',
    'integer' => ':Attribute harus berupa bilangan bulat.',
    'boolean' => ':Attribute harus bernilai ya atau tidak.',
    'array' => ':Attribute tidak valid.',
    'email' => ':Attribute harus berupa alamat email yang valid.',
    'unique' => ':Attribute sudah dipakai.',
    'exists' => ':Attribute tidak ditemukan atau tidak aktif.',
    'distinct' => ':Attribute tidak boleh sama dalam satu pesanan.',
    'in' => ':Attribute tidak dikenal.',
    'enum' => ':Attribute tidak dikenal.',
    'file' => ':Attribute gagal diunggah.',
    'uploaded' => ':Attribute gagal diunggah. Ukurannya mungkin terlalu besar.',
    'mimes' => ':Attribute harus berformat JPG, PNG, atau WebP.',
    'dimensions' => 'Ukuran :attribute harus antara 200 dan 5000 piksel di setiap sisi.',
    'regex' => 'Format :attribute tidak valid.',
    'max' => ['string' => ':Attribute maksimal :max karakter.', 'file' => ':Attribute maksimal 5 MB.'],
    'min' => ['string' => ':Attribute minimal :min karakter.'],
    'between' => [
        'numeric' => ':Attribute harus antara :min dan :max.',
        'array' => ':Attribute harus berisi :min sampai :max baris.',
    ],
    'password' => [
        'letters' => ':Attribute harus mengandung huruf.',
        'numbers' => ':Attribute harus mengandung angka.',
    ],
    'custom' => [
        'sku' => ['regex' => 'SKU hanya boleh berisi huruf besar, angka, dan tanda hubung.'],
    ],
    'attributes' => [
        'email' => 'email', 'password' => 'kata sandi', 'name' => 'nama', 'role' => 'peran',
        'code' => 'kode', 'sku' => 'SKU', 'unit' => 'satuan', 'price' => 'harga', 'reorder_level' => 'batas stok menipis',
        'quantity' => 'jumlah', 'counted' => 'hasil hitung', 'note' => 'catatan',
        'product_id' => 'produk', 'warehouse_id' => 'gudang', 'customer_name' => 'nama pelanggan',
        'items' => 'daftar barang', 'items.*.product_id' => 'produk', 'items.*.quantity' => 'jumlah', 'type' => 'jenis', 'photo' => 'foto',
    ],
];
