import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { fill, seoPages, SITE_URL } from './seo.config.ts';

/** One real HTML page per tool and language, a sitemap, and the offline service worker. */
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'" />`;

function site(): Plugin {
  const pages = seoPages();
  return {
    name: 'staypdf-site',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        // In a build, pages are filled in generateBundle from the raw template.
        if (!ctx.server) return html;
        const wanted = (ctx.originalUrl ?? ctx.path).split('?')[0] ?? '/';
        const page = pages.find((p) => `/${p.file.replace(/index\.html$/, '')}` === wanted) ?? pages[0];
        // Vite's dev server injects inline scripts, so the CSP is only set in builds.
        return page ? fill(html, { ...page.values, CSP: '' }) : html;
      },
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') return;
      const template = String(index.source);
      for (const [i, page] of pages.entries()) {
        const source = fill(template, { ...page.values, CSP });
        if (i === 0) index.source = source;
        else this.emitFile({ type: 'asset', fileName: page.file, source });
      }
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
        ...pages.map((p) => `  <url><loc>${p.url}</loc></url>`),
        '</urlset>',
        '',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`,
      });

      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      // Only the shell is fetched up front; each tool, pdf.js and the engine are cached when first used.
      const shell = files.filter((f) => /^assets\/index-.*\.(js|css)$/.test(f) || /schibsted.*\.woff2$/.test(f));
      const precache = [
        '/',
        ...pages.map((p) => `/${p.file.replace(/index\.html$/, '')}`),
        ...shell.map((f) => `/${f}`),
        '/manifest.webmanifest',
        '/favicon.svg',
        '/icon-192.png',
      ];
      const version = createHash('sha256').update(files.sort().join()).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(version, [...new Set(precache)]) });
    },
  };
}

function serviceWorker(version: string, precache: string[]): string {
  return `// Offline support. Only StayPDF's own files are cached: documents never go through here.
const CACHE = 'staypdf-${version}';
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('staypdf-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('/'))));
    return;
  }
  const cacheable = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/pdfjs/') || url.pathname.startsWith('/fonts/');
  if (!cacheable) return;
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })),
  );
});
`;
}

export default defineConfig({
  base: '/',
  plugins: [react(), site()],
  build: {
    target: ['es2022', 'chrome100', 'firefox100', 'safari15'],
    sourcemap: false,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
  },
  worker: { format: 'es' },
  server: { port: 5173 },
});
