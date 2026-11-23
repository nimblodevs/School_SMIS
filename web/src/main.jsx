import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import App from './App.jsx';
import { AuthToastListener } from './components/Auth/AuthToastListener.jsx';
import './index.css';
import { AuthBootstrap } from './lib/AuthBootstrap.jsx';
import { announceQueryError } from './lib/queryErrorToast.js';
import { ThemeProvider } from './lib/ThemeProvider.jsx';

const queryClient = new QueryClient({
  // Load failures are reported only as toasts, so pages can drop inline
  // error banners that would repeat the same message.
  queryCache: new QueryCache({ onError: announceQueryError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

window.addEventListener('vite:preloadError', (event) => {
  const retryKey = 'schoolSmisPreloadReloadAt';
  const lastAttempt = Number(window.sessionStorage.getItem(retryKey) || 0);
  if (!Number.isFinite(lastAttempt) || Date.now() - lastAttempt > 15_000) {
    event.preventDefault();
    window.sessionStorage.setItem(retryKey, String(Date.now()));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthBootstrap>
            <App />
          </AuthBootstrap>
          <AuthToastListener />
          <Toaster position="top-center" richColors closeButton />
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
