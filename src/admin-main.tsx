import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import AdminApp from './AdminApp';

function registerAdminPwaInstantUpdate(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedOnce = false;

  const triggerSafeReload = () => {
    if (!hadController || reloadedOnce) return;
    try {
      const last = Number(sessionStorage.getItem('kp_admin_sw_reloaded_at') || '0');
      if (Date.now() - last < 8000) return;
      sessionStorage.setItem('kp_admin_sw_reloaded_at', String(Date.now()));
    } catch {
      // Ignore storage access errors in private browsing modes
    }
    reloadedOnce = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', triggerSafeReload);

  const registerNow = () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });

        reg.update().catch(() => {});

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  };

  if (document.readyState === 'complete') {
    registerNow();
  } else {
    window.addEventListener('load', registerNow, { once: true });
  }
}

registerAdminPwaInstantUpdate();

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>
);
