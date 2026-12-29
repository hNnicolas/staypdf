import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { loadCatalog, translator } from './i18n';
import type { Route } from './routes';

export { LOCALES, LOCALE_CODES } from './i18n';
export { INFO_PAGES, TOOLS, pathFor } from './routes';
export { FAQ } from './pages/faq';
export { site } from './config/site';

export async function render(route: Route) {
  await loadCatalog(route.locale);
  const html = renderToString(
    <StrictMode>
      <App initial={route} />
    </StrictMode>,
  );
  return { html, t: translator(route.locale) };
}
