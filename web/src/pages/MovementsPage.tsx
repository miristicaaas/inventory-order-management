import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { get } from '../api';
import { Empty, Header, Notice, Pager, Sku, Spinner, Tabs } from '../components';
import { angka, MUTASI, waktu } from '../format';
import type { Movement, Page } from '../types';

export function MovementsPage() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['movements', { type, page }],
    queryFn: () => get<Page<Movement>>('stock-movements', { type, page }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="page">
      <Header title="Riwayat stok" />
      <div className="filters">
        <Tabs label="Jenis mutasi" value={type} options={[['', 'Semua'], ...Object.entries(MUTASI)]} onChange={(next) => { setType(next); setPage(1); }} />
      </div>
      {query.isPending && <Spinner />}
      {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
      {query.data && <><MovementTable rows={query.data.data} /><Pager meta={query.data.meta} onPage={setPage} /></>}
    </div>
  );
}

export function MovementTable({ rows, hideProduct = false }: { rows: Movement[]; hideProduct?: boolean }) {
  if (rows.length === 0) return <Empty>Belum ada mutasi stok.</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Mutasi</th>{!hideProduct && <th>Produk</th>}<th className="wide-only">Gudang</th><th className="num">Jumlah</th><th className="num wide-only">Saldo</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{MUTASI[row.type]}{row.order && <> <Link to={`/pesanan/${row.order.id}`}>{row.order.number}</Link></>}{row.note && `: ${row.note}`}<small>{waktu(row.created_at)}, {row.user}</small></td>
              {!hideProduct && <td><Link to={`/produk/${row.product.id}`}>{row.product.name}</Link><Sku>{row.product.sku}</Sku></td>}
              <td className="wide-only">{row.warehouse.name}</td>
              <td className={`num ${row.quantity > 0 ? 'in' : 'out'}`}>{row.quantity > 0 ? '+' : '−'}{angka(Math.abs(row.quantity))}</td>
              <td className="num wide-only">{angka(row.balance_after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
