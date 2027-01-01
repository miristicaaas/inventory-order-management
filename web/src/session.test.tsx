import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { SessionGate } from './session';

const user = { id: 1, name: 'Admin Uji', email: 'admin@contoh.test', role: 'admin' };
const replies: Record<string, unknown> = {
  'GET /api/session': { user: null },
  'POST /api/login': { user },
  'POST /api/logout': { user: null },
  'GET /api/exports': { data: [] },
};
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('berpindah layar setelah masuk dan setelah keluar', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string, init: RequestInit) => Promise.resolve(new Response(JSON.stringify(replies[`${init.method} ${url}`]), { status: 200 }))));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/laporan']}><SessionGate><App /></SessionGate></MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.type(await screen.findByLabelText('Email'), 'admin@contoh.test');
  await userEvent.type(screen.getByLabelText('Kata sandi'), 'rahasia');
  await userEvent.click(screen.getByRole('button', { name: 'Masuk' }));

  expect(await screen.findByText('Admin Uji')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Keluar' }));
  expect(await screen.findByRole('heading', { name: 'Masuk ke akun Anda' })).toBeTruthy();
});
