import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Order } from '../types';
import { OrderPage } from './OrderPage';

const order: Order = {
  id: 7, number: 'SO-2027-00007', customer_name: 'Kedai Uji', status: 'draft', total: 30000, note: null,
  warehouse: { id: 1, code: 'GD', name: 'Gudang Utama' }, created_by: 'Sales', created_at: '2027-01-02T03:00:00Z',
  items: [{ product: { id: 1, sku: 'KOPI-1', name: 'Kopi', unit: 'pak', photo_url: null }, quantity: 2, unit_price: 15000, subtotal: 30000 }],
  histories: [{ from: null, to: 'draft', user: 'Sales', at: '2027-01-02T03:00:00Z' }],
  actions: ['edit', 'approve', 'cancel'],
};
const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

function open(data: Order, onPost: () => Promise<Response> = () => json(200, { data })) {
  vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => (init.method === 'POST' ? onPost() : json(200, { data }))));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/pesanan/7']}><Routes><Route path="/pesanan/:id" element={<OrderPage />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('hanya menampilkan tombol yang diizinkan server', async () => {
  open({ ...order, actions: ['cancel'] });
  expect(await screen.findByRole('button', { name: 'Batalkan pesanan' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Setujui pesanan' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Ubah pesanan' })).toBeNull();
});

it('menjelaskan barang mana yang stoknya kurang', async () => {
  open(order, () => json(409, { message: 'Stok tidak mencukupi untuk menyetujui pesanan ini.', details: [{ product_id: 1, sku: 'KOPI-1', name: 'Kopi', requested: 2, available: 1 }] }));
  await userEvent.click(await screen.findByRole('button', { name: 'Setujui pesanan' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Stok tidak mencukupi');
  expect(alert.textContent).toContain('diminta 2, tersedia 1');
});
