import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { get, post, put } from '../api';
import { Empty, Field, fieldError, FormError, Header, Modal, Notice, Pager, Sku, Spinner, Tabs } from '../components';
import { angka, rupiah } from '../format';
import { Thumb } from '../Photo';
import { isLow, ProductCard } from '../ProductCard';
import { useCan } from '../session';
import type { Page, Product, Single } from '../types';

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const isAdmin = useCan('admin');
  const search = params.get('cari') ?? '';
  const low = params.get('menipis') === '1';
  const view = params.get('tampilan') === 'daftar' ? 'daftar' : 'etalase';
  const page = Number(params.get('hal') ?? 1);

  const query = useQuery({
    queryKey: ['products', { search, low, page }],
    queryFn: () => get<Page<Product>>('products', { search, low_stock: low ? 1 : undefined, page, per_page: 12 }),
    placeholderData: keepPreviousData,
  });
  const change = (key: string, value: string) => setParams((old) => {
    if (value) old.set(key, value); else old.delete(key);
    if (key !== 'hal' && key !== 'tampilan') old.delete('hal');
    return old;
  }, { replace: true });

  return (
    <div className="page">
      <Header title="Produk">{isAdmin && <button type="button" className="button primary" onClick={() => setCreating(true)}>Tambah produk</button>}</Header>
      <div className="filters">
        <input type="search" aria-label="Cari nama atau SKU" placeholder="Cari nama atau SKU" value={search} onChange={(e) => change('cari', e.target.value)} />
        <label className="check"><input type="checkbox" checked={low} onChange={(e) => change('menipis', e.target.checked ? '1' : '')} /> Hanya stok menipis</label>
        <Tabs label="Tampilan" value={view} options={[['etalase', 'Etalase'], ['daftar', 'Daftar']]} onChange={(next) => change('tampilan', next === 'daftar' ? next : '')} />
      </div>
      {query.isPending && <Spinner />}
      {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
      {query.data && (query.data.data.length === 0 ? <Empty>Tidak ada produk yang cocok.</Empty> : (
        <>
          {view === 'etalase' ? <ul className="cards">{query.data.data.map((product) => <ProductCard key={product.id} product={product} />)}</ul> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Produk</th><th className="num">Harga</th><th className="num">Fisik</th><th className="num">Tersedia</th></tr></thead>
              <tbody>
                {query.data.data.map((product) => (
                  <tr key={product.id} className={product.is_active ? undefined : 'muted'}>
                    <td><div className="with-thumb"><Thumb product={product} /><div><Link to={`/produk/${product.id}`}>{product.name}</Link><Sku>{product.sku}</Sku>{!product.is_active && <em>Nonaktif</em>}</div></div></td>
                    <td className="num">{rupiah(product.price)}</td>
                    <td className="num">{angka(product.on_hand)}</td>
                    <td className="num"><Available product={product} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          <Pager meta={query.data.meta} onPage={(next) => change('hal', String(next))} />
        </>
      ))}
      {creating && <ProductForm onClose={() => setCreating(false)} />}
    </div>
  );
}

function Available({ product }: { product: Product }) {
  const low = isLow(product);
  return <span className={low ? 'low' : undefined}>{angka(product.available)} {product.unit}{low && <small>Menipis</small>}</span>;
}

export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const save = useMutation({
    mutationFn: (body: Partial<Product>) => product ? put<Single<Product>>(`products/${product.id}`, body) : post<Single<Product>>('products', body),
    onSuccess: async ({ data }) => {
      await Promise.all([client.invalidateQueries({ queryKey: ['products'] }), client.invalidateQueries({ queryKey: ['dashboard'] })]);
      onClose();
      if (!product) navigate(`/produk/${data.id}`); // Langkah berikutnya, foto dan stok awal, ada di halaman produk.
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({
      sku: String(form.get('sku')).trim().toUpperCase(),
      name: String(form.get('name')),
      unit: String(form.get('unit')),
      price: Number(form.get('price')),
      reorder_level: Number(form.get('reorder_level')),
      is_active: product ? form.get('is_active') === 'on' : true,
    });
  };
  const error = (name: string) => fieldError(save.error, name);

  return (
    <Modal title={product ? 'Ubah produk' : 'Tambah produk'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Nama produk" name="name" required maxLength={150} defaultValue={product?.name} error={error('name')} />
        <div className="row">
          <Field label="SKU" name="sku" required maxLength={40} defaultValue={product?.sku} hint="Contoh: KOPI-ARB-250" error={error('sku')} />
          <Field label="Satuan" name="unit" required maxLength={20} defaultValue={product?.unit} hint="Contoh: pak, botol" error={error('unit')} />
        </div>
        <div className="row">
          <Field label="Harga jual (Rp)" name="price" type="number" min={0} required defaultValue={product?.price} error={error('price')} />
          <Field label="Batas stok menipis" name="reorder_level" type="number" min={0} required defaultValue={product?.reorder_level ?? 0} error={error('reorder_level')} />
        </div>
        {product && <label className="check"><input type="checkbox" name="is_active" defaultChecked={product.is_active} /> Produk aktif dan bisa dipesan</label>}
        <FormError error={save.error} />
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>Batal</button>
          <button className="button primary" disabled={save.isPending}>{save.isPending ? 'Menyimpan…' : 'Simpan produk'}</button>
        </div>
      </form>
    </Modal>
  );
}
