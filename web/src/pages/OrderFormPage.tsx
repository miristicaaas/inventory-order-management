import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { get, post, put } from '../api';
import { Field, fieldError, FormError, Header, Notice, Select, Sku, Spinner } from '../components';
import { angka, rupiah } from '../format';
import type { Order, Page, Product, Single, Warehouse } from '../types';

interface Line { product: Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'price'>; quantity: number }

export function OrderFormPage() {
  const { id } = useParams();
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => get<{ data: Warehouse[] }>('warehouses'), staleTime: Infinity });
  const order = useQuery({ queryKey: ['orders', Number(id)], queryFn: () => get<Single<Order>>(`orders/${id}`), enabled: id !== undefined });

  const error = warehouses.error ?? order.error;
  if (error) return <Notice error={error} />;
  if (!warehouses.data || (id && !order.data)) return <Spinner />;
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
    <>
      <p className="crumb"><Link to="/pesanan">Pesanan</Link></p>
      <Header title={order ? `Ubah ${order.number}` : 'Buat pesanan'} />
      <form onSubmit={submit} className="panel order-form">
        <div className="row">
          <Field label="Nama pelanggan" name="customer_name" required maxLength={150} defaultValue={order?.customer_name} error={fieldError(save.error, 'customer_name')} />
          <Select label="Gudang asal" name="warehouse_id" value={warehouseId} onChange={(e) => setWarehouseId(Number(e.target.value))} error={fieldError(save.error, 'warehouse_id')}>
            {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
          </Select>
        </div>
        <ProductPicker warehouseId={warehouseId} chosen={lines.map((line) => line.product.id)} onPick={(product) => setLines((old) => [...old, { product, quantity: 1 }])} />
        {fieldError(save.error, 'items') && <p className="form-error" role="alert">{fieldError(save.error, 'items')}</p>}
        {lines.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Produk</th><th className="num">Jumlah</th><th className="num">Subtotal</th><th><span className="sr">Hapus</span></th></tr></thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={line.product.id}>
                    <td>{line.product.name}<Sku>{line.product.sku}</Sku>
                      {[`items.${index}.product_id`, `items.${index}.quantity`].map((name) => fieldError(save.error, name) && <small key={name} className="field-error">{fieldError(save.error, name)}</small>)}
                    </td>
                    <td className="num"><input className="quantity" type="number" min={1} max={100000} required aria-label={`Jumlah ${line.product.name}`} value={line.quantity || ''} onChange={(e) => setQuantity(line.product.id, Number(e.target.value))} /> {line.product.unit}</td>
                    <td className="num">{rupiah(line.product.price * line.quantity)}</td>
                    <td className="num"><button type="button" className="icon-button" aria-label={`Hapus ${line.product.name}`} onClick={() => setLines((old) => old.filter((other) => other !== line))}>×</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th colSpan={2}>Perkiraan total</th><td className="num"><strong>{rupiah(lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0))}</strong></td><td /></tr></tfoot>
            </table>
          </div>
        )}
        <Field label="Catatan (opsional)" name="note" maxLength={1000} defaultValue={order?.note ?? ''} error={fieldError(save.error, 'note')} />
        <FormError error={save.error} />
        <div className="form-actions">
          <Link className="button" to={order ? `/pesanan/${order.id}` : '/pesanan'}>Batal</Link>
          <button className="button primary" disabled={save.isPending || lines.length === 0}>{save.isPending ? 'Menyimpan…' : 'Simpan sebagai draf'}</button>
        </div>
      </form>
    </>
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
                <span>{product.name} <Sku>{product.sku}</Sku></span><span>{angka(product.available)} {product.unit} di gudang ini, {rupiah(product.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
