import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { get } from '../api';
import { Empty, Notice, Spinner, useTitle } from '../components';
import { angka, hari, rupiah, rupiahSingkat, STATUS } from '../format';
import { Photo } from '../Photo';
import { ProductCard } from '../ProductCard';
import { useUser } from '../session';
import type { Dashboard, OrderStatus, Role } from '../types';

/** Pekerjaan utama setiap peran: itulah yang tampil paling besar di halaman ini. */
const TASK: Record<Role, { status: OrderStatus; text: string; done: string; action: string }> = {
  admin: { status: 'draft', text: 'pesanan menunggu persetujuan', done: 'Semua pesanan sudah diperiksa', action: 'Periksa pesanan' },
  warehouse: { status: 'approved', text: 'pesanan siap dikirim', done: 'Tidak ada pesanan yang perlu dikirim', action: 'Kirim pesanan' },
  sales: { status: 'shipped', text: 'pesanan sedang dalam pengiriman', done: 'Tidak ada pesanan dalam pengiriman', action: 'Lihat pesanan' },
};
const FLOW: [OrderStatus, string][] = [['draft', 'Menunggu persetujuan'], ['approved', 'Siap dikirim'], ['shipped', 'Dalam pengiriman'], ['completed', 'Sudah diterima']];

export function DashboardPage() {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => get<Dashboard>('dashboard') });
  useTitle('Dashboard');

  if (query.isPending) return <div className="page"><Spinner /></div>;
  if (query.isError) return <div className="page"><Notice error={query.error} onRetry={() => query.refetch()} /></div>;
  return <Content data={query.data} />;
}

function Content({ data }: { data: Dashboard }) {
  const task = TASK[useUser().role];
  const waiting = data.orders_by_status[task.status];
  const featured = data.low_stock[0];

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>{waiting > 0 ? `${angka(waiting)} ${task.text}` : task.done}</h1>
          <Link className="button primary" to={waiting > 0 ? `/pesanan?status=${task.status}` : '/pesanan'}>{waiting > 0 ? task.action : 'Lihat semua pesanan'}</Link>
        </div>
        {featured && (
          <Link className="hero-product" to={`/produk/${featured.id}`}>
            <Photo product={featured} eager />
            <span><strong>{featured.name}</strong> tinggal {angka(featured.available)} {featured.unit}</span>
          </Link>
        )}
      </section>

      <div className="page">
        <section aria-labelledby="alur">
          <h2 id="alur" className="sr">Jumlah pesanan per tahap</h2>
          <ul className="flow">
            {FLOW.map(([status, hint]) => (
              <li key={status}>
                <Link to={`/pesanan?status=${status}`}><strong>{angka(data.orders_by_status[status])}</strong><span>{STATUS[status]}</span><small>{hint}</small></Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="menipis">
          <div className="section-head">
            <h2 id="menipis">Segera isi ulang</h2>
            {data.low_stock_count > 4 && <Link to="/produk?menipis=1">Lihat {angka(data.low_stock_count)} produk</Link>}
          </div>
          {data.low_stock.length === 0
            ? <Empty>Semua stok masih di atas batas minimum.</Empty>
            : <ul className="cards">{data.low_stock.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}</ul>}
        </section>

        <section aria-labelledby="kirim">
          <h2 id="kirim">Pengiriman 14 hari terakhir</h2>
          <ShippedChart days={data.shipped_per_day} />
        </section>
        <p className="footnote">{angka(data.active_products)} produk aktif dengan nilai persediaan {rupiah(data.stock_value)} menurut harga jual.</p>
      </div>
    </>
  );
}

function ShippedChart({ days }: { days: Dashboard['shipped_per_day'] }) {
  const max = Math.max(...days.map((day) => day.total), 1);
  const total = days.reduce((sum, day) => sum + day.total, 0);
  return (
    <figure className="chart">
      <figcaption><strong>{rupiahSingkat(total)}</strong><span>dari {angka(days.reduce((sum, day) => sum + day.orders, 0))} pesanan</span></figcaption>
      <ol>
        {days.map((day, index) => (
          <li key={day.date}>
            <span className={day.total === max ? 'bar top' : 'bar'} tabIndex={0} aria-label={`${hari(day.date)}: ${rupiah(day.total)}, ${day.orders} pesanan`}
              data-tip={`${hari(day.date)}: ${rupiah(day.total)}`} style={{ height: `${day.total === 0 ? 1 : Math.max(4, (day.total / max) * 100)}%` }} />
            <small>{index % 3 === 1 ? hari(day.date) : ''}</small>
          </li>
        ))}
      </ol>
    </figure>
  );
}
