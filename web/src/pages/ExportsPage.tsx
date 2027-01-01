import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '../api';
import { Empty, FormError, Header, Notice, Spinner } from '../components';
import { LAPORAN, waktu } from '../format';
import type { ExportFile, ExportType } from '../types';

const ISI: Record<ExportType, string> = {
  stocks: 'Jumlah fisik, dialokasikan, dan tersedia di setiap gudang.',
  orders: 'Semua pesanan dengan pelanggan, status, dan totalnya.',
  movements: 'Setiap barang masuk, keluar, dan penyesuaian.',
};

export function ExportsPage() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['exports'],
    queryFn: () => get<{ data: ExportFile[] }>('exports'),
    // Diperiksa berkala hanya selama masih ada laporan yang diproses worker.
    refetchInterval: ({ state }) => (state.data?.data.some((file) => file.status === 'pending') ? 2000 : false),
  });
  const create = useMutation({
    mutationFn: (type: ExportType) => post('exports', { type }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['exports'] }),
  });

  return (
    <div className="page">
      <Header title="Laporan" />
      <ul className="tiles">
        {(Object.keys(LAPORAN) as ExportType[]).map((type) => (
          <li key={type} className={`tile-${type}`}>
            <h2>{LAPORAN[type]}</h2>
            <p>{ISI[type]}</p>
            <button type="button" className="button primary" aria-label={`Buat CSV ${LAPORAN[type]}`} disabled={create.isPending} onClick={() => create.mutate(type)}>Buat CSV</button>
          </li>
        ))}
      </ul>
      <FormError error={create.error} />
      <section aria-labelledby="berkas">
        <h2 id="berkas">Laporan Anda</h2>
        <p>Berkas disimpan selama tujuh hari.</p>
        {query.isPending && <Spinner />}
        {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
        {query.data && (query.data.data.length === 0 ? <Empty>Belum ada laporan. Pilih salah satu jenis di atas.</Empty> : (
          <ul className="lines">
            {query.data.data.map((file) => (
              <li key={file.id}>
                <div className="grow"><strong>{LAPORAN[file.type]}</strong><small>{waktu(file.created_at)}</small></div>
                {file.status === 'ready' ? <a className="button small" href={`/api/exports/${file.id}/download`}>Unduh</a> : <span>{file.status === 'pending' ? 'Sedang dibuat…' : 'Gagal dibuat. Coba buat ulang.'}</span>}
              </li>
            ))}
          </ul>
        ))}
      </section>
    </div>
  );
}
