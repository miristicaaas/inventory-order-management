import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { get } from '../api';
import { Badge, Empty, Header, Notice, Pager, Spinner } from '../components';
import { rupiah, STATUS, waktu } from '../format';
import { useCan } from '../session';
import type { OrderSummary, Page } from '../types';

export function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const canCreate = useCan('admin', 'sales');
  const status = params.get('status') ?? '';
  const search = params.get('cari') ?? '';
  const page = Number(params.get('hal') ?? 1);
  const query = useQuery({
    queryKey: ['orders', { status, search, page }],
    queryFn: () => get<Page<OrderSummary>>('orders', { status, search, page }),
    placeholderData: keepPreviousData,
  });
  const change = (key: string, value: string) => setParams((old) => {
    if (value) old.set(key, value); else old.delete(key);
    if (key !== 'hal') old.delete('hal');
    return old;
  }, { replace: true });

  return (
    <>
      <Header title="Pesanan">{canCreate && <Link className="button primary" to="/pesanan/baru">Buat pesanan</Link>}</Header>
      <div className="filters">
        <input type="search" aria-label="Cari nomor atau pelanggan" placeholder="Cari nomor atau pelanggan" value={search} onChange={(e) => change('cari', e.target.value)} />
        <select aria-label="Status pesanan" value={status} onChange={(e) => change('status', e.target.value)}>
          <option value="">Semua status</option>
          {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {query.isPending && <Spinner />}
      {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
      {query.data && (query.data.data.length === 0 ? <Empty>Tidak ada pesanan yang cocok.</Empty> : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nomor</th><th>Pelanggan</th><th>Gudang</th><th>Status</th><th className="num">Total</th></tr></thead>
              <tbody>
                {query.data.data.map((order) => (
                  <tr key={order.id}>
                    <td className="nowrap"><Link to={`/pesanan/${order.id}`}>{order.number}</Link><small>{waktu(order.created_at)}</small></td>
                    <td>{order.customer_name}</td>
                    <td>{order.warehouse.name}</td>
                    <td><Badge status={order.status} /></td>
                    <td className="num">{rupiah(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={query.data.meta} onPage={(next) => change('hal', String(next))} />
        </>
      ))}
    </>
  );
}
