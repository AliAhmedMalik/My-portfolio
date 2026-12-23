import '@fontsource-variable/public-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/ui';
import './index.css';
import { ApiError } from './lib/api';
import { AuthProvider } from './lib/auth';
import { LanguageProvider } from './lib/i18n';

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
});
createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><LanguageProvider><ToastProvider><BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter></ToastProvider></LanguageProvider></QueryClientProvider></StrictMode>,
);
