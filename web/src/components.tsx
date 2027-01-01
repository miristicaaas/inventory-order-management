import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ApiError } from './api';
import { STATUS } from './format';
import type { OrderStatus, Page } from './types';

export const Spinner = ({ label = 'Memuat data' }: { label?: string }) => <p className="loading" role="status">{label}…</p>;

export function Notice({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="notice" role="alert">
      <p>{error.message}</p>
      {onRetry && <button type="button" className="button" onClick={onRetry}>Coba lagi</button>}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export const Sku = ({ children }: { children: string }) => <span className="sku">{children}</span>;

export const Badge = ({ status }: { status: OrderStatus }) => <span className={`badge badge-${status}`}>{STATUS[status]}</span>;

export function useTitle(title: string) {
  useEffect(() => { document.title = `${title} | Inventaris dan Pesanan`; }, [title]);
}

export function Header({ title, children }: { title: string; children?: ReactNode }) {
  useTitle(title);
  return <header className="page-header"><h1>{title}</h1>{children && <div className="actions">{children}</div>}</header>;
}

/** Deretan pilihan yang hanya satu bisa aktif, misalnya status pesanan. */
export function Tabs<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([key, text]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>)}
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; hint?: string; error?: string }

export function Field({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  const description = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={description ? `${id}-d` : undefined} {...input} />
      {description && <small id={`${id}-d`} className={error ? 'field-error' : undefined}>{description}</small>}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { label: string; error?: string }

export function Select({ label, error, children, ...select }: SelectProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} aria-invalid={!!error} {...select}>{children}</select>
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

/** Dialog bawaan browser: fokus terkunci dan tombol Esc berfungsi tanpa pustaka tambahan. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { ref.current?.showModal?.(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose}>
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Tutup" onClick={onClose}>×</button>
      </div>
      {children}
    </dialog>
  );
}

export function Pager({ meta, onPage }: { meta: Page<unknown>['meta']; onPage: (page: number) => void }) {
  if (meta.last_page <= 1) return null;
  return (
    <nav className="pager" aria-label="Halaman">
      <button type="button" className="button" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)}>Sebelumnya</button>
      <span>Halaman {meta.current_page} dari {meta.last_page}</span>
      <button type="button" className="button" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>Berikutnya</button>
    </nav>
  );
}

/** Pesan kesalahan untuk satu kolom isian. */
export const fieldError = (error: Error | null, name: string) => (error instanceof ApiError ? error.errors[name]?.[0] : undefined);

/** Kesalahan yang tidak menempel pada kolom mana pun. */
export function FormError({ error }: { error: Error | null }) {
  if (!error || (error instanceof ApiError && Object.keys(error.errors).length > 0)) return null;
  return <p className="form-error" role="alert">{error.message}</p>;
}
