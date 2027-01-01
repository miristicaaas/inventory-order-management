// Menjalankan alur kerja utama di Chrome sungguhan dan menyimpan tangkapan layarnya.
// Memakai data demo yang baru: jalankan setelah `docker compose down --volumes && docker compose up -d`.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const FOLDER = 'tangkapan-layar';
mkdirSync(FOLDER, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1360, height: 850 } });
page.setDefaultTimeout(15_000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  // Penolakan 409 memang bagian dari alur di bawah.
  if (message.type() === 'error' && !message.text().includes('409')) errors.push(message.text());
});

const button = (name) => page.getByRole('button', { name, exact: true });
const shot = async (name, fullPage = false) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600); // Animasi tahap pesanan selesai dulu.
  await page.screenshot({ path: `${FOLDER}/${name}.jpg`, type: 'jpeg', quality: 82, fullPage });
};
const login = async (email) => {
  await page.goto(BASE);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Kata sandi').fill('Demo-12345');
  await button('Masuk').click();
  await button('Keluar').waitFor();
};
const pick = async (search, name) => {
  await page.getByLabel('Tambah barang').fill(search);
  await page.getByRole('button', { name }).click();
};

await page.goto(BASE);
await page.getByLabel('Email').waitFor();
await shot('masuk');

// Penjualan membuat pesanan yang melebihi stok.
await login('sales@contoh.test');
await page.goto(`${BASE}/pesanan/baru`);
await page.getByLabel('Nama pelanggan').fill('Kedai Contoh');
await pick('teh', /Teh Melati/);
await page.getByLabel('Jumlah Teh Melati Celup isi 50').fill('120');
await pick('kopi', /Arabika/);
await shot('formulir');
await button('Simpan sebagai draf').click();
await page.getByRole('heading', { level: 1, name: /^SO-/ }).waitFor();
const order = page.url();
assert.equal(await button('Setujui pesanan').count(), 0, 'Penjualan tidak boleh menyetujui pesanan.');
await button('Keluar').click();
await page.getByLabel('Email').waitFor();

// Admin ditolak karena stok kurang, menambah stok, lalu menyetujui.
await login('admin@contoh.test');
await page.getByRole('heading', { level: 1, name: /menunggu persetujuan/ }).waitFor();
await shot('dashboard');
await page.goto(`${BASE}/produk`);
await page.getByRole('link', { name: /Sirup Karamel/ }).waitFor();
await shot('etalase');
await button('Daftar').click();
await page.getByRole('table').waitFor();
await shot('daftar');
await page.goto(order);
await button('Setujui pesanan').click();
await page.getByRole('alert').getByText('diminta 120').waitFor();
await shot('pesanan');
await page.getByRole('link', { name: 'Teh Melati Celup isi 50' }).click();
await button('Catat barang masuk').waitFor();
await shot('produk');
await button('Catat barang masuk').click();
await page.getByLabel(/Jumlah masuk/).fill('200');
await button('Simpan barang masuk').click();
await page.getByRole('dialog').waitFor({ state: 'detached' });
await page.goto(order);
await button('Setujui pesanan').click();
await button('Kirim barang').waitFor();
await shot('disetujui');

// Laporan dibuat worker lalu bisa diunduh.
await page.goto(`${BASE}/laporan`);
await page.getByRole('button', { name: 'Buat CSV Riwayat stok' }).click();
const download = page.waitForEvent('download');
await page.getByRole('link', { name: 'Unduh' }).first().click({ timeout: 30_000 });
assert.match((await download).suggestedFilename(), /^movements-.*\.csv$/);
await shot('laporan');

// Tidak boleh ada halaman yang melebar ke samping di HP.
await page.setViewportSize({ width: 390, height: 844 });
for (const [name, path] of [['hp-dashboard', '/'], ['hp-etalase', '/produk'], ['hp-riwayat', '/mutasi'], ['hp-pesanan', new URL(order).pathname], ['hp-laporan', '/laporan']]) {
  await page.goto(BASE + path);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForLoadState('networkidle');
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, `${path} melebar di layar HP.`);
  await shot(name);
}
assert.deepEqual(errors, [], 'Tidak boleh ada kesalahan di konsol browser.');
await browser.close();
console.log('Semua langkah browser lulus.');
