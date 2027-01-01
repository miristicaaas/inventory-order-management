import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { get } from './api';
import { Notice, Spinner } from './components';
import { Login } from './pages/Login';
import type { Role, User } from './types';

const SessionContext = createContext<User | null>(null);

export function SessionGate({ children }: { children: ReactNode }) {
  const session = useQuery({ queryKey: ['session'], queryFn: () => get<{ user: User | null }>('session'), staleTime: Infinity });

  if (session.isPending) return <div className="center"><Spinner label="Membuka aplikasi" /></div>;
  if (session.isError) return <div className="center"><Notice error={session.error} onRetry={() => session.refetch()} /></div>;
  if (!session.data.user) return <Login />;
  return <SessionContext.Provider value={session.data.user}>{children}</SessionContext.Provider>;
}

export function useUser(): User {
  const user = useContext(SessionContext);
  if (!user) throw new Error('useUser harus dipakai di dalam SessionGate.');
  return user;
}

export const useCan = (...roles: Role[]) => roles.includes(useUser().role);
