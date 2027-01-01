import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { get } from '../api';
import { Empty, Header, Notice, Sku, Spinner } from '../components';
import { angka, hari, rupiah, rupiahSingkat, STATUS } from '../format';
import type { Dashboard, OrderStatus } from '../types';

const OPEN: OrderStatus[] = ['draft', 'approved', 'shipped'];

export function DashboardPage() {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => get<Dashboard>('dashboard') });

  return (
    <>
      <Header title="Dashboard" />
      {query.isPending && <Spinner />}
      {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
      {query.data && <Content data={query.data} />}
    </>
  );
}

function Content({ data }: { data: Dashboard }) {
  return (
    <>
      <section className="panel" aria-labelledby="alur">
        <h2 id="alur">Pesanan yang perlu ditindaklanjuti</h2>
        <div className="pipeline">
          {OPEN.map((status) => (
            <Link key={status} to={`/pesanan?status=${status}`} className={`stage stage-${status}`}>
              <strong>{angka(data.orders_by_status[status])}</strong>
              <span>{STATUS[status]}</span>
              <small>{{ draft: 'Menunggu persetujuan', approved: 'Siap dikirim', shipped: 'Menunggu konfirmasi selesai' }[status as 'draft']}</small>
            </Link>
          ))}
        </div>
      </section>
      <div className="split">
        <section className="panel" aria-labelledby="kirim">
          <h2 id="kirim">Nilai pengiriman 14 hari terakhir</h2>
          <ShippedChart days={data.shipped_per_day} />
        </section>
        <section className="panel" aria-labelledby="menipis">
          <h2 id="menipis">Stok menipis <span className="count">{angka(data.low_stock_count)}</span></h2>
          {data.low_stock.length === 0 ? <Empty>Semua stok di atas batas minimum.</Empty> : (
            <ul className="low-list">
              {data.low_stock.map((product) => (
                <li key={product.id}>
                  <div><Link to={`/produk/${product.id}`}>{product.name}</Link><Sku>{product.sku}</Sku></div>
                  <span><strong>{angka(product.available)}</strong> dari batas {angka(product.reorder_level)} {product.unit}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="footnote">{angka(data.active_products)} produk aktif. Nilai persediaan saat ini {rupiah(data.stock_value)} berdasarkan harga jual.</p>
    </>
  );
}

function ShippedChart({ days }: { days: Dashboard['shipped_per_day'] }) {
  const max = Math.max(...days.map((day) => day.total), 1);
  const total = days.reduce((sum, day) => sum + day.total, 0);
  return (
    <figure className="chart">
      <figcaption><strong>{rupiahSingkat(total)}</strong> dari {angka(days.reduce((sum, day) => sum + day.orders, 0))} pesanan</figcaption>
      <ol>
        {days.map((day, index) => (
          <li key={day.date}>
            <span className="bar" tabIndex={0} aria-label={`${hari(day.date)}: ${rupiah(day.total)}, ${day.orders} pesanan`}
              data-tip={`${hari(day.date)}: ${rupiah(day.total)}`} style={{ height: `${day.total === 0 ? 1 : Math.max(4, (day.total / max) * 100)}%` }} />
            <small>{index % 3 === 1 ? hari(day.date) : ''}</small>
          </li>
        ))}
      </ol>
    </figure>
  );
}
