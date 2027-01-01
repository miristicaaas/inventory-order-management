import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { get, post, put } from '../api';
import { Field, fieldError, FormError, Header, Notice, Select, Spinner } from '../components';
import { angka, rupiah } from '../format';
import { Thumb } from '../Photo';
import type { Order, Page, Product, Single, Warehouse } from '../types';

interface Line { product: Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'price'>; quantity: number }

export function OrderFormPage() {
  const { id } = useParams();
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => get<{ data: Warehouse[] }>('warehouses'), staleTime: Infinity });
  const order = useQuery({ queryKey: ['orders', Number(id)], queryFn: () => get<Single<Order>>(`orders/${id}`), enabled: id !== undefined });

  const error = warehouses.error ?? order.error;
  if (error) return <div className="page"><Notice error={error} /></div>;
  if (!warehouses.data || (id && !order.data)) return <div className="page"><Spinner /></div>;
  return <OrderForm key={id ?? 'baru'} warehouses={warehouses.data.data} order={order.data?.data} />;
}

function OrderForm({ warehouses, order }: { warehouses: Warehouse[]; order?: Order }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [lines, setLines] = useState<Line[]>(order?.items.map((item) => ({ product: { ...item.product, price: item.unit_price }, quantity: item.quantity })) ?? []);
  const [warehouseId, setWarehouseId] = useState(order?.warehouse.id ?? warehouses[0]?.id ?? 0);
  const save = useMutation({
    mutationFn: (body: object) => order ? put<Single<Order>>(`orders/${order.id}`, body) : post<Single<Order>>('orders', body),
    onSuccess: async ({ data }) => {
      await client.invalidateQueries({ queryKey: ['orders'] });
      await client.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/pesanan/${data.id}`);
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({
      customer_name: String(form.get('customer_name')),
      warehouse_id: warehouseId,
      note: String(form.get('note')) || null,
      items: lines.map((line) => ({ product_id: line.product.id, quantity: line.quantity })),
    });
  };
  const setQuantity = (productId: number, quantity: number) =>
    setLines((old) => old.map((line) => (line.product.id === productId ? { ...line, quantity } : line)));

  return (
    <div className="page">
      <p className="crumb"><Link to="/pesanan">Semua pesanan</Link></p>
      <Header title={order ? `Ubah ${order.number}` : 'Buat pesanan'} />
      <form onSubmit={submit} className="order">
        <div>
          <ProductPicker warehouseId={warehouseId} chosen={lines.map((line) => line.product.id)} onPick={(product) => setLines((old) => [...old, { product, quantity: 1 }])} />
          {fieldError(save.error, 'items') && <p className="form-error" role="alert">{fieldError(save.error, 'items')}</p>}
          <ul className="lines">
            {lines.map((line, index) => (
              <li key={line.product.id}>
                <Thumb product={line.product} />
                <div className="grow">{line.product.name}<small>{rupiah(line.product.price)} per {line.product.unit}</small>
                  {[`items.${index}.product_id`, `items.${index}.quantity`].map((name) => fieldError(save.error, name) && <small key={name} className="field-error">{fieldError(save.error, name)}</small>)}
                </div>
                <input className="quantity" type="number" min={1} max={100000} required aria-label={`Jumlah ${line.product.name}`} value={line.quantity || ''} onChange={(e) => setQuantity(line.product.id, Number(e.target.value))} />
                <strong className="line-total">{rupiah(line.product.price * line.quantity)}</strong>
                <button type="button" className="icon-button" aria-label={`Hapus ${line.product.name}`} onClick={() => setLines((old) => old.filter((other) => other !== line))}>×</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="summary">
          <Field label="Nama pelanggan" name="customer_name" required maxLength={150} defaultValue={order?.customer_name} error={fieldError(save.error, 'customer_name')} />
          <Select label="Gudang asal" name="warehouse_id" value={warehouseId} onChange={(e) => setWarehouseId(Number(e.target.value))} error={fieldError(save.error, 'warehouse_id')}>
            {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
          </Select>
          <Field label="Catatan (opsional)" name="note" maxLength={1000} defaultValue={order?.note ?? ''} error={fieldError(save.error, 'note')} />
          <dl><dt>Perkiraan total</dt><dd className="total">{rupiah(lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0))}</dd></dl>
          <FormError error={save.error} />
          <button className="button primary wide" disabled={save.isPending || lines.length === 0}>{save.isPending ? 'Menyimpan…' : 'Simpan sebagai draf'}</button>
          <Link className="button wide" to={order ? `/pesanan/${order.id}` : '/pesanan'}>Batal</Link>
        </div>
      </form>
    </div>
  );
}

function ProductPicker({ warehouseId, chosen, onPick }: { warehouseId: number; chosen: number[]; onPick: (product: Product) => void }) {
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['products', { picker: search, warehouseId }],
    queryFn: () => get<Page<Product>>('products', { search, warehouse_id: warehouseId, active: 1, per_page: 6 }),
    enabled: search.trim().length >= 2,
  });
  const results = search.trim().length >= 2 ? query.data?.data.filter((product) => !chosen.includes(product.id)) : undefined;

  return (
    <div className="picker">
      <Field label="Tambah barang" type="search" autoComplete="off" value={search} hint="Ketik minimal dua huruf nama atau SKU."
        onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
      {results && (
        <ul>
          {results.length === 0 && <li className="empty">Tidak ada produk lain yang cocok.</li>}
          {results.map((product) => (
            <li key={product.id}>
              <button type="button" onClick={() => { onPick(product); setSearch(''); }}>
                <Thumb product={product} /><span className="grow">{product.name}<small>{product.sku}</small></span><span className="picker-stock">{angka(product.available)} {product.unit} di gudang ini, {rupiah(product.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
