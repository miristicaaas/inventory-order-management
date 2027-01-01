import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import { ProductCard } from './ProductCard';
import type { Product } from './types';

const product: Product = { id: 1, sku: 'A-1', name: 'Lemon', unit: 'pak', price: 1000, reorder_level: 5, is_active: true, on_hand: 9, available: 9, photo_url: '/api/products/1/photo?v=1' };
const show = (changes: Partial<Product>) => render(<MemoryRouter><ul><ProductCard product={{ ...product, ...changes }} /></ul></MemoryRouter>);
afterEach(cleanup);

it('menampilkan foto, atau keterangan bila belum ada', () => {
  const { container } = show({});
  expect(container.querySelector('img')?.getAttribute('src')).toBe(product.photo_url);
  cleanup();
  show({ photo_url: null });
  expect(screen.getByText('Belum ada foto')).toBeTruthy();
});

it('menandai stok menipis, habis, dan produk nonaktif', () => {
  show({ available: 5 });
  expect(screen.getByText('Tinggal 5')).toBeTruthy();
  show({ available: 0 });
  expect(screen.getByText('Habis')).toBeTruthy();
  show({ available: 0, is_active: false });
  expect(screen.getByText('Nonaktif')).toBeTruthy();
});
