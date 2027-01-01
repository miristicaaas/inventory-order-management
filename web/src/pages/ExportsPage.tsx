import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post } from '../api';
import { Empty, FormError, Header, Notice, Spinner } from '../components';
import { LAPORAN, waktu } from '../format';
import type { ExportFile, ExportType } from '../types';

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
    <>
      <Header title="Laporan" />
      <section className="panel" aria-labelledby="buat">
        <h2 id="buat">Buat laporan CSV</h2>
        <p>Laporan diproses di latar belakang dan disimpan selama tujuh hari.</p>
        <div className="actions">
          {(Object.keys(LAPORAN) as ExportType[]).map((type) => <button key={type} type="button" className="button" disabled={create.isPending} onClick={() => create.mutate(type)}>{LAPORAN[type]}</button>)}
        </div>
        <FormError error={create.error} />
      </section>
      <section className="panel" aria-labelledby="berkas">
        <h2 id="berkas">Laporan Anda</h2>
        {query.isPending && <Spinner />}
        {query.isError && <Notice error={query.error} onRetry={() => query.refetch()} />}
        {query.data && (query.data.data.length === 0 ? <Empty>Belum ada laporan. Pilih jenis laporan di atas.</Empty> : (
          <ul className="low-list">
            {query.data.data.map((file) => (
              <li key={file.id}>
                <div>{LAPORAN[file.type]}<small>{waktu(file.created_at)}</small></div>
                {file.status === 'ready' ? <a className="button" href={`/api/exports/${file.id}/download`}>Unduh</a> : <span>{file.status === 'pending' ? 'Sedang dibuat…' : 'Gagal dibuat. Coba buat ulang.'}</span>}
              </li>
            ))}
          </ul>
        ))}
      </section>
    </>
  );
}
