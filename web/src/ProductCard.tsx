import { Link } from 'react-router';
import { angka, rupiah } from './format';
import { fieldColor, Pack } from './Pack';
import type { Product } from './types';

export const isLow = (product: Product) => product.is_active && product.reorder_level > 0 && product.available <= product.reorder_level;

/** Kartu etalase: gambar besar, nama, harga, dan jumlah yang masih bisa dijual. */
export function ProductCard({ product }: { product: Product }) {
  const flag = !product.is_active ? 'Nonaktif' : product.available <= 0 ? 'Habis' : isLow(product) ? `Tinggal ${angka(product.available)}` : null;
  return (
    <li className={product.is_active ? 'card' : 'card inactive'}>
      <Link to={`/produk/${product.id}`}>
        <span className="card-image" style={{ background: fieldColor(product.sku) }}>
          <Pack product={product} />
          {flag && <span className="flag">{flag}</span>}
        </span>
        <span className="card-name">{product.name}</span>
        <span className="card-meta"><span>{rupiah(product.price)}</span><span>{angka(product.available)} {product.unit}</span></span>
      </Link>
    </li>
  );
}
