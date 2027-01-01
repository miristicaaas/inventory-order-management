import type { ExportType, Movement, OrderAction, OrderStatus, Role } from './types';

const ZONE = 'Asia/Jakarta';
const number = new Intl.NumberFormat('id-ID');
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: ZONE });
const shortDay = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const angka = (value: number) => number.format(value);
export const rupiah = (value: number) => `Rp${number.format(value)}`;
export const rupiahSingkat = (value: number) => {
  if (value >= 1e9) return `Rp${number.format(Math.round(value / 1e8) / 10)} miliar`;
  if (value >= 1e6) return `Rp${number.format(Math.round(value / 1e5) / 10)} juta`;
  return rupiah(value);
};
export const waktu = (iso: string) => dateTime.format(new Date(iso));
export const hari = (date: string) => shortDay.format(new Date(`${date}T00:00:00Z`));

export const STATUS: Record<OrderStatus, string> = {
  draft: 'Draf', approved: 'Disetujui', shipped: 'Dikirim', completed: 'Selesai', cancelled: 'Dibatalkan',
};
export const AKSI: Record<OrderAction, string> = {
  edit: 'Ubah pesanan', approve: 'Setujui pesanan', ship: 'Kirim barang', complete: 'Tandai selesai', cancel: 'Batalkan pesanan',
};
export const MUTASI: Record<Movement['type'], string> = { receipt: 'Barang masuk', adjustment: 'Penyesuaian', shipment: 'Pengiriman' };
export const PERAN: Record<Role, string> = { admin: 'Admin', warehouse: 'Petugas gudang', sales: 'Penjualan' };
export const LAPORAN: Record<ExportType, string> = { stocks: 'Stok per gudang', orders: 'Daftar pesanan', movements: 'Riwayat stok' };
