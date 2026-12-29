import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-600.css';
import './styles.css';
import { App } from './App';
import { registerServiceWorker } from './sw-register';
import { isLocale, loadCatalog } from './i18n';
import { parsePath, pathFor } from './routes';

// The Mac app always opens on "/": start in the language last chosen, or the system's.
if (__DESKTOP__ && location.pathname === '/') {
  const wanted =
    localStorage.getItem('locale') ?? navigator.languages.map((l) => l.slice(0, 2).toLowerCase()).find(isLocale);
  if (wanted && isLocale(wanted) && wanted !== 'en') history.replaceState(null, '', pathFor(wanted, null));
}

const root = document.getElementById('root');
loadCatalog(parsePath(location.pathname).locale)
  .catch(() => {
    // Missing catalog chunk (offline before it was cached): English strings stand in.
  })
  .then(() => {
    if (!root) return;
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
registerServiceWorker();
if (__DESKTOP__) void import('./desktop').then((m) => m.routeExternalLinks());
