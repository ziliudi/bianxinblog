import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SnackbarProvider } from 'notistack';
import { ErrorBoundary } from '@/components/Common/ErrorBoundary';
import App from './App.tsx';

const CHUNK_RELOAD_KEY = 'bianxinblog-chunk-reload-at';
window.addEventListener('vite:preloadError', (event) => {
  const now = Date.now();
  try {
    const previous = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (now - previous < 60_000) return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // Storage may be unavailable in private browsing; still attempt one reload.
  }
  event.preventDefault();
  window.location.reload();
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => {
        // SW 注册成功，浏览器将在满足 PWA 条件时自动提示安装应用
      })
      .catch(() => {
        // SW 注册失败不影响页面正常使用
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <SnackbarProvider maxSnack={3} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <App />
      </SnackbarProvider>
    </ErrorBoundary>
  </StrictMode>,
);
