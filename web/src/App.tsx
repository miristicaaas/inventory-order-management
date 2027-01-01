import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate, NavLink, Route, Routes } from 'react-router';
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
  ['/', 'Dashboard'], ['/pesanan', 'Pesanan'], ['/produk', 'Produk'], ['/mutasi', 'Riwayat stok'], ['/laporan', 'Laporan'],
] as const;

export function App() {
  const user = useUser();
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => post('logout'),
    onSuccess: () => setSession(client, null),
  });

  return (
    <div className="shell">
      <a className="skip" href="#isi">Langsung ke isi</a>
      <aside>
        <p className="brand">Inventaris <br />&amp; Pesanan</p>
        <nav aria-label="Menu utama">
          {MENU.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
        </nav>
        <div className="account">
          <strong>{user.name}</strong>
          <span>{PERAN[user.role]}</span>
          <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>Keluar</button>
        </div>
      </aside>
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
    </div>
  );
}
