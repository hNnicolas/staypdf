import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { LOCALES, loadCatalog } from './i18n';
import { refreshTools } from './lib/offline';
import { parsePath } from './routes';

const root = document.getElementById('root') as HTMLElement;
const initial = parsePath(location.pathname);
await loadCatalog(initial.locale);
const app = (
  <StrictMode>
    <App initial={initial} />
  </StrictMode>
);
// Built pages are already filled in. The development server sends an empty one, and the 404 page
// is only built in one language.
if (root.firstElementChild && document.documentElement.lang === LOCALES[initial.locale].tag) hydrateRoot(root, app);
else createRoot(root).render(app);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      const { active } = await navigator.serviceWorker.ready;
      active?.postMessage(performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname));
      await refreshTools();
    } catch {
      // Offline use is a bonus: the site works without it.
    }
  };
  // After the page is loaded, so it never slows it down.
  if (document.readyState === 'complete') void register();
  else addEventListener('load', () => void register());
}
