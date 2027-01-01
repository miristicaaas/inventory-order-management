import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { get, post } from '../api';
import { Field, fieldError, FormError, Header, Modal, Notice, Select, Sku, Spinner } from '../components';
import { angka, rupiah } from '../format';
import { useCan } from '../session';
import type { Page, Movement, Product, Single, WarehouseStock } from '../types';
import { MovementTable } from './MovementsPage';
import { ProductForm } from './ProductsPage';

type Dialog = 'edit' | 'receipt' | 'adjustment' | null;

export function ProductPage() {
  const id = Number(useParams().id);
  const [dialog, setDialog] = useState<Dialog>(null);
  const isAdmin = useCan('admin');
  const canMoveStock = useCan('admin', 'warehouse');
  const product = useQuery({ queryKey: ['products', id], queryFn: () => get<Single<Product>>(`products/${id}`) });
  const stocks = useQuery({ queryKey: ['products', id, 'stocks'], queryFn: () => get<{ data: WarehouseStock[] }>('stocks', { product_id: id }) });
  const movements = useQuery({ queryKey: ['products', id, 'movements'], queryFn: () => get<Page<Movement>>('stock-movements', { product_id: id }) });

  if (product.isPending) return <Spinner />;
  if (product.isError) return <Notice error={product.error} onRetry={() => product.refetch()} />;
  const item = product.data.data;

  return (
    <>
      <p className="crumb"><Link to="/produk">Produk</Link></p>
      <Header title={item.name}>
        {isAdmin && <button type="button" className="button" onClick={() => setDialog('edit')}>Ubah</button>}
        {canMoveStock && <button type="button" className="button" onClick={() => setDialog('adjustment')}>Sesuaikan stok</button>}
        {canMoveStock && <button type="button" className="button primary" onClick={() => setDialog('receipt')}>Catat barang masuk</button>}
      </Header>
      <p className="facts"><Sku>{item.sku}</Sku> {rupiah(item.price)} per {item.unit} · batas menipis {angka(item.reorder_level)} {item.unit}{!item.is_active && ' · nonaktif'}</p>

      <section className="panel" aria-labelledby="per-gudang">
        <h2 id="per-gudang">Stok per gudang</h2>
        {stocks.data ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Gudang</th><th className="num">Fisik</th><th className="num">Dialokasikan</th><th className="num">Tersedia</th></tr></thead>
              <tbody>
                {stocks.data.data.map((row) => (
                  <tr key={row.warehouse.id}><td>{row.warehouse.name}</td><td className="num">{angka(row.on_hand)}</td><td className="num">{angka(row.reserved)}</td><td className="num"><strong>{angka(row.available)}</strong></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : stocks.isError ? <Notice error={stocks.error} /> : <Spinner />}
      </section>
      <section className="panel" aria-labelledby="riwayat">
        <h2 id="riwayat">Riwayat stok terbaru</h2>
        {movements.data ? <MovementTable rows={movements.data.data} hideProduct /> : movements.isError ? <Notice error={movements.error} /> : <Spinner />}
      </section>

      {dialog === 'edit' && <ProductForm product={item} onClose={() => setDialog(null)} />}
      {(dialog === 'receipt' || dialog === 'adjustment') && stocks.data && (
        <StockForm kind={dialog} product={item} stocks={stocks.data.data} onClose={() => setDialog(null)} />
      )}
    </>
  );
}

function StockForm({ kind, product, stocks, onClose }: { kind: 'receipt' | 'adjustment'; product: Product; stocks: WarehouseStock[]; onClose: () => void }) {
  const client = useQueryClient();
  const [warehouseId, setWarehouseId] = useState(stocks[0]?.warehouse.id ?? 0);
  const current = stocks.find((row) => row.warehouse.id === warehouseId);
  const isReceipt = kind === 'receipt';
  const save = useMutation({
    mutationFn: (body: object) => post(isReceipt ? 'stock-receipts' : 'stock-adjustments', body),
    onSuccess: async () => {
      await Promise.all(['products', 'dashboard', 'movements'].map((key) => client.invalidateQueries({ queryKey: [key] })));
      onClose();
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({
      product_id: product.id, warehouse_id: warehouseId, note: String(form.get('note')) || null,
      [isReceipt ? 'quantity' : 'counted']: Number(form.get('amount')),
    });
  };

  return (
    <Modal title={isReceipt ? 'Catat barang masuk' : 'Sesuaikan stok'} onClose={onClose}>
      <form onSubmit={submit}>
        <Select label="Gudang" value={warehouseId} onChange={(e) => setWarehouseId(Number(e.target.value))} error={fieldError(save.error, 'warehouse_id')}>
          {stocks.map(({ warehouse }) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
        </Select>
        <Field label={isReceipt ? `Jumlah masuk (${product.unit})` : `Hasil hitung fisik (${product.unit})`} name="amount" type="number" min={isReceipt ? 1 : 0} required
          hint={current && `Catatan saat ini: ${angka(current.on_hand)} fisik, ${angka(current.reserved)} dialokasikan.`}
          error={fieldError(save.error, isReceipt ? 'quantity' : 'counted')} />
        <Field label={isReceipt ? 'Catatan (opsional)' : 'Alasan penyesuaian'} name="note" maxLength={255} required={!isReceipt} error={fieldError(save.error, 'note')} />
        <FormError error={save.error} />
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>Batal</button>
          <button className="button primary" disabled={save.isPending}>{save.isPending ? 'Menyimpan…' : isReceipt ? 'Simpan barang masuk' : 'Simpan penyesuaian'}</button>
        </div>
      </form>
    </Modal>
  );
}
