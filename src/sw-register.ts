/** Offline support: only the app's own files are cached, never a document. */
export function registerServiceWorker(): void {
  if (__DESKTOP__ || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline mode is optional; the app works the same online.
    });
  });
}
