import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { get, post } from '../api';
import { Field, fieldError, FormError, Modal, Notice, Select, Sku, Spinner, useTitle } from '../components';
import { angka, rupiah } from '../format';
import { Photo } from '../Photo';
import { isLow } from '../ProductCard';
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

  useTitle(product.data?.data.name ?? 'Produk');

  if (product.isPending) return <div className="page"><Spinner /></div>;
  if (product.isError) return <div className="page"><Notice error={product.error} onRetry={() => product.refetch()} /></div>;
  const item = product.data.data;

  const low = isLow(item);

  return (
    <div className="page">
      <div className="product">
        <div className="product-image"><Photo product={item} eager />{isAdmin && <PhotoUpload product={item} />}</div>
        <div className="product-info">
          <p className="crumb"><Link to="/produk">Semua produk</Link></p>
          <h1>{item.name}</h1>
          <p className="price">{rupiah(item.price)} <span>per {item.unit}</span></p>
          <p className="stock-count"><strong>{angka(item.available)}</strong> {item.unit} bisa dijual</p>
          <p className={low ? 'stock-note low' : 'stock-note'}>{!item.is_active ? 'Produk ini nonaktif dan tidak bisa dipesan.' : low ? `Sudah menyentuh batas isi ulang, yaitu ${angka(item.reorder_level)} ${item.unit}.` : `Batas isi ulang ${angka(item.reorder_level)} ${item.unit}.`}</p>
          <div className="actions">
            {canMoveStock && <button type="button" className="button primary" onClick={() => setDialog('receipt')}>Catat barang masuk</button>}
            {canMoveStock && <button type="button" className="button" onClick={() => setDialog('adjustment')}>Sesuaikan stok</button>}
            {isAdmin && <button type="button" className="button" onClick={() => setDialog('edit')}>Ubah produk</button>}
          </div>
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
          <p className="sku-line">SKU <Sku>{item.sku}</Sku></p>
        </div>
      </div>
      <section aria-labelledby="riwayat">
        <h2 id="riwayat">Riwayat stok</h2>
        {movements.data ? <MovementTable rows={movements.data.data} hideProduct /> : movements.isError ? <Notice error={movements.error} /> : <Spinner />}
      </section>

      {dialog === 'edit' && <ProductForm product={item} onClose={() => setDialog(null)} />}
      {(dialog === 'receipt' || dialog === 'adjustment') && stocks.data && (
        <StockForm kind={dialog} product={item} stocks={stocks.data.data} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function PhotoUpload({ product }: { product: Product }) {
  const client = useQueryClient();
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.set('photo', file);
      return post<Single<Product>>(`products/${product.id}/photo`, form);
    },
    onSuccess: () => Promise.all(['products', 'dashboard', 'orders', 'movements'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) upload.mutate(file);
    event.target.value = ''; // Berkas yang sama bisa dipilih lagi setelah gagal.
  };

  return (
    <div className="photo-upload">
      <label className="button small">
        {upload.isPending ? 'Mengunggah…' : product.photo_url ? 'Ganti foto' : 'Tambah foto'}
        <input className="sr" type="file" accept="image/jpeg,image/png,image/webp" disabled={upload.isPending} onChange={pick} />
      </label>
      {upload.isError && <p className="form-error" role="alert">{fieldError(upload.error, 'photo') ?? upload.error.message}</p>}
    </div>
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
