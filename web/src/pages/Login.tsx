import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent } from 'react';
import { post } from '../api';
import { Field, fieldError, FormError, useTitle } from '../components';
import { Pack } from '../Pack';
import { setSession } from '../sessionCache';
import type { User } from '../types';

// Hiasan saja; bukan data dari server.
const SHELF = [
  { sku: 'CUP-KTS-08', name: 'Gelas Kertas', unit: 'slof' },
  { sku: 'KOPI-ARB-250', name: 'Kopi Arabika', unit: 'pak' },
  { sku: 'SRP-VNL-750', name: 'Sirup Vanila', unit: 'botol' },
  { sku: 'TEH-MLT-050', name: 'Teh Melati', unit: 'kotak' },
];

export function Login() {
  const client = useQueryClient();
  const login = useMutation({
    mutationFn: (body: { email: string; password: string }) => post<{ user: User }>('login', body),
    onSuccess: ({ user }) => setSession(client, user),
  });
  useTitle('Masuk');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate({ email: String(form.get('email')), password: String(form.get('password')) });
  };

  return (
    <main className="login">
      <div className="login-art">
        <p>Stok rapi, pesanan jalan.</p>
        <div className="shelf">{SHELF.map((product) => <Pack key={product.sku} product={product} />)}</div>
      </div>
      <form onSubmit={submit}>
        <p className="wordmark">Inventaris</p>
        <h1>Masuk ke akun Anda</h1>
        <Field label="Email" name="email" type="email" autoComplete="username" required autoFocus error={fieldError(login.error, 'email')} />
        <Field label="Kata sandi" name="password" type="password" autoComplete="current-password" required error={fieldError(login.error, 'password')} />
        <FormError error={login.error} />
        <button className="button primary wide" disabled={login.isPending}>{login.isPending ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </main>
  );
}
