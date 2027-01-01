import type { ProductRef } from './types';

interface PhotoProps { product: Pick<ProductRef, 'name' | 'photo_url'>; className?: string; eager?: boolean }

/**
 * Foto produk di atas bidang abu-abu muda. Teks alternatifnya kosong karena nama produk selalu tertulis di sebelahnya.
 * mix-blend-mode di CSS menyatukan latar putih foto dengan bidangnya.
 */
export function Photo({ product, className = '', eager = false }: PhotoProps) {
  return (
    <span className={`photo ${className}`}>
      {product.photo_url
        ? <img src={product.photo_url} alt="" width={1000} height={1000} loading={eager ? 'eager' : 'lazy'} />
        : <span className="photo-empty">Belum ada foto</span>}
    </span>
  );
}

/** Gambar kecil untuk baris daftar. */
export const Thumb = ({ product }: { product: PhotoProps['product'] }) => (
  <span className="photo thumb">{product.photo_url && <img src={product.photo_url} alt="" width={1000} height={1000} loading="lazy" />}</span>
);
