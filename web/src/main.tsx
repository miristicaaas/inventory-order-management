import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { ApiError } from './api';
import { App } from './App';
import { SessionGate } from './session';
import './styles.css';

// Sesi habis di permintaan mana pun langsung mengembalikan pengguna ke halaman masuk.
const onError = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) client.setQueryData(['session'], { user: null });
};
const client = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: (count, error) => count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <SessionGate><App /></SessionGate>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
