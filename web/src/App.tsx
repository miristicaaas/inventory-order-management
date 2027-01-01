import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router';
import { post } from './api';
import { PERAN } from './format';
import { DashboardPage } from './pages/DashboardPage';
import { ExportsPage } from './pages/ExportsPage';
import { MovementsPage } from './pages/MovementsPage';
import { OrderFormPage } from './pages/OrderFormPage';
import { OrderPage } from './pages/OrderPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductPage } from './pages/ProductPage';
import { ProductsPage } from './pages/ProductsPage';
import { useUser } from './session';
import { setSession } from './sessionCache';

const MENU = [
  ['/', 'Dashboard'], ['/pesanan', 'Pesanan'], ['/produk', 'Produk'], ['/mutasi', 'Riwayat'], ['/laporan', 'Laporan'],
] as const;

export function App() {
  const user = useUser();
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => post('logout'),
    onSuccess: () => setSession(client, null),
  });

  return (
    <>
      <a className="skip" href="#isi">Langsung ke isi</a>
      <header className="topbar">
        <Link className="wordmark" to="/">Inventaris</Link>
        <nav aria-label="Menu utama">
          {MENU.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
        </nav>
        <div className="account">
          <span><strong>{user.name}</strong><small>{PERAN[user.role]}</small></span>
          <button type="button" className="button small" onClick={() => logout.mutate()} disabled={logout.isPending}>Keluar</button>
        </div>
      </header>
      <main id="isi">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/produk" element={<ProductsPage />} />
          <Route path="/produk/:id" element={<ProductPage />} />
          <Route path="/mutasi" element={<MovementsPage />} />
          <Route path="/pesanan" element={<OrdersPage />} />
          <Route path="/pesanan/baru" element={<OrderFormPage />} />
          <Route path="/pesanan/:id" element={<OrderPage />} />
          <Route path="/pesanan/:id/ubah" element={<OrderFormPage />} />
          <Route path="/laporan" element={<ExportsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
