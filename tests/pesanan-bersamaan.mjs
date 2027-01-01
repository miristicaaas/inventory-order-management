// Menguji lewat HTTP sungguhan: 12 pesanan disetujui pada saat yang sama, padahal stok hanya cukup untuk 5.
// Jalankan setelah `docker compose up -d`: node tests/pesanan-bersamaan.mjs
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const STOCK = 5;
const ORDERS = 12;
const cookies = new Map();

async function call(method, path, body) {
  const response = await fetch(`${BASE}/api/${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      'X-XSRF-TOKEN': decodeURIComponent(cookies.get('XSRF-TOKEN') ?? ''),
    },
    body: body && JSON.stringify(body),
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(';');
    cookies.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1));
  }
  return { status: response.status, json: await response.json().catch(() => null) };
}
async function expectOk(promise) {
  const result = await promise;
  assert.ok(result.status < 300, `HTTP ${result.status}: ${JSON.stringify(result.json)}`);
  return result.json;
}

await call('GET', 'session');
assert.equal((await call('POST', 'login', { email: 'admin@contoh.test', password: 'salah-sekali' })).status, 422);
await expectOk(call('POST', 'login', { email: 'admin@contoh.test', password: 'Demo-12345' }));

const warehouse = (await expectOk(call('GET', 'warehouses'))).data[0];
const sku = `UJI-${Date.now()}`;
// Dua produk dengan urutan dibalik di setiap pesanan ganjil: tanpa urutan kunci yang tetap, ini memicu deadlock.
const products = [];
for (const suffix of ['A', 'B']) {
  const product = (await expectOk(call('POST', 'products', { sku: `${sku}-${suffix}`, name: `Produk uji ${suffix}`, unit: 'pcs', price: 1000, reorder_level: 0 }))).data;
  await expectOk(call('POST', 'stock-receipts', { product_id: product.id, warehouse_id: warehouse.id, quantity: STOCK }));
  products.push(product);
}
const orders = [];
for (let i = 0; i < ORDERS; i++) {
  const items = products.map((product) => ({ product_id: product.id, quantity: 1 }));
  if (i % 2) items.reverse();
  orders.push((await expectOk(call('POST', 'orders', { customer_name: `Pelanggan uji ${i}`, warehouse_id: warehouse.id, items }))).data.id);
}

const results = await Promise.all(orders.map((id) => call('POST', `orders/${id}/approve`)));
const count = (status) => results.filter((result) => result.status === status).length;
console.log(`Disetujui: ${count(200)}, ditolak karena stok: ${count(409)}, lainnya: ${ORDERS - count(200) - count(409)}`);
assert.equal(count(200), STOCK, 'Jumlah yang disetujui harus sama persis dengan stok.');
assert.equal(count(409), ORDERS - STOCK, 'Sisanya harus ditolak dengan rapi, bukan galat server.');

for (const product of products) {
  const stock = (await expectOk(call('GET', `stocks?product_id=${product.id}`))).data.find((row) => row.warehouse.id === warehouse.id);
  assert.deepEqual([stock.on_hand, stock.reserved, stock.available], [STOCK, STOCK, 0]);
}

// Satu pesanan dikirim lima kali bersamaan: barang hanya boleh keluar sekali.
const approved = orders[results.findIndex((result) => result.status === 200)];
const shipments = await Promise.all(Array.from({ length: 5 }, () => call('POST', `orders/${approved}/ship`)));
assert.equal(shipments.filter((result) => result.status === 200).length, 1, 'Pengiriman hanya boleh berhasil sekali.');
const after = (await expectOk(call('GET', `stocks?product_id=${products[0].id}`))).data.find((row) => row.warehouse.id === warehouse.id);
assert.deepEqual([after.on_hand, after.reserved], [STOCK - 1, STOCK - 1]);

// Laporan harus selesai dibuat oleh worker, bukan oleh permintaan web.
const report = (await expectOk(call('POST', 'exports', { type: 'movements' }))).data;
assert.equal(report.status, 'pending');
let status = 'pending';
for (let i = 0; i < 20 && status === 'pending'; i++) {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  status = (await expectOk(call('GET', 'exports'))).data.find((file) => file.id === report.id).status;
}
assert.equal(status, 'ready', 'Worker antrean harus menyelesaikan laporan.');
console.log('Semua pemeriksaan lulus.');
