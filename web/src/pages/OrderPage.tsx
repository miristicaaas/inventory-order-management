import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError, get, post } from '../api';
import { Badge, Header, Modal, Notice, Sku, Spinner } from '../components';
import { AKSI, angka, rupiah, STATUS, waktu } from '../format';
import type { Order, OrderAction, OrderStatus, Shortage, Single } from '../types';

const STEPS: OrderStatus[] = ['draft', 'approved', 'shipped', 'completed'];

export function OrderPage() {
  const id = Number(useParams().id);
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const query = useQuery({ queryKey: ['orders', id], queryFn: () => get<Single<Order>>(`orders/${id}`) });
  const act = useMutation({
    mutationFn: (action: OrderAction) => post<Single<Order>>(`orders/${id}/${action}`),
    onSuccess: (data) => client.setQueryData(['orders', id], data),
    // Setelah gagal pun data dimuat ulang: orang lain mungkin sudah memproses pesanan ini.
    onSettled: () => {
      setConfirming(false);
      return Promise.all(['orders', 'products', 'movements', 'dashboard'].map((key) => client.invalidateQueries({ queryKey: [key] })));
    },
  });

  if (query.isPending) return <Spinner />;
  if (query.isError) return <Notice error={query.error} onRetry={() => query.refetch()} />;
  const order = query.data.data;
  const main = order.actions.find((action) => action !== 'edit' && action !== 'cancel');

  return (
    <>
      <p className="crumb"><Link to="/pesanan">Pesanan</Link></p>
      <Header title={order.number}>
        {order.actions.includes('cancel') && <button type="button" className="button danger" disabled={act.isPending} onClick={() => setConfirming(true)}>{AKSI.cancel}</button>}
        {order.actions.includes('edit') && <Link className="button" to={`/pesanan/${id}/ubah`}>{AKSI.edit}</Link>}
        {main && <button type="button" className="button primary" disabled={act.isPending} onClick={() => act.mutate(main)}>{act.isPending ? 'Memproses…' : AKSI[main]}</button>}
      </Header>
      {act.isError && <ActionError error={act.error} />}
      {order.status === 'cancelled' ? <p><Badge status="cancelled" /></p> : <Rail status={order.status} />}

      <div className="split wide-left">
        <section className="panel" aria-labelledby="barang">
          <h2 id="barang">Barang</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Produk</th><th className="num">Jumlah</th><th className="num wide-only">Harga</th><th className="num">Subtotal</th></tr></thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.product.id}>
                    <td><Link to={`/produk/${item.product.id}`}>{item.product.name}</Link><Sku>{item.product.sku}</Sku></td>
                    <td className="num">{angka(item.quantity)} {item.product.unit}</td>
                    <td className="num wide-only">{rupiah(item.unit_price)}</td>
                    <td className="num">{rupiah(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th>Total</th><td /><td className="wide-only" /><td className="num"><strong>{rupiah(order.total)}</strong></td></tr></tfoot>
            </table>
          </div>
        </section>
        <section className="panel" aria-labelledby="rincian">
          <h2 id="rincian">Rincian</h2>
          <dl>
            <dt>Pelanggan</dt><dd>{order.customer_name}</dd>
            <dt>Gudang asal</dt><dd>{order.warehouse.name}</dd>
            {order.note && <><dt>Catatan</dt><dd>{order.note}</dd></>}
          </dl>
          <h2>Jejak proses</h2>
          <ol className="history">
            {order.histories.map((entry) => <li key={entry.to}><strong>{STATUS[entry.to]}</strong><small>{entry.user}, {waktu(entry.at)}</small></li>)}
          </ol>
        </section>
      </div>

      {confirming && (
        <Modal title="Batalkan pesanan ini?" onClose={() => setConfirming(false)}>
          <p>{order.status === 'approved' ? 'Stok yang sudah dialokasikan akan dikembalikan. ' : ''}Pesanan yang dibatalkan tidak bisa dibuka lagi.</p>
          <div className="form-actions">
            <button type="button" className="button" onClick={() => setConfirming(false)}>Kembali</button>
            <button type="button" className="button danger" disabled={act.isPending} onClick={() => act.mutate('cancel')}>Batalkan pesanan</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Rail({ status }: { status: OrderStatus }) {
  const current = STEPS.indexOf(status);
  return (
    <ol className="rail" aria-label="Tahap pesanan">
      {STEPS.map((step, index) => (
        <li key={step} className={index <= current ? 'done' : undefined} aria-current={index === current ? 'step' : undefined}>{STATUS[step]}</li>
      ))}
    </ol>
  );
}

export function ActionError({ error }: { error: Error }) {
  const shortages = error instanceof ApiError ? (error.details as Shortage[]) : [];
  return (
    <div className="notice" role="alert">
      <p>{error.message}</p>
      {shortages.length > 0 && (
        <ul>{shortages.map((item) => <li key={item.product_id}><strong>{item.name}</strong>: diminta {angka(item.requested)}, tersedia {angka(item.available)}</li>)}</ul>
      )}
    </div>
  );
}
