import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fill, seoPages, SITE_URL } from './seo.config.ts';

/** One real HTML page per tool and language, a sitemap, and the offline service worker. */
const DESKTOP = process.env.STAYPDF_DESKTOP === '1';
// The desktop app talks to its native side over Tauri's IPC protocol, and to nothing else.
const CONNECT = DESKTOP ? "'self' ipc: http://ipc.localhost" : "'self'";
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src ${CONNECT}; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'" />`;

const publicFiles = (dir: string): string[] =>
  readdirSync(join('public', dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => '/' + relative('public', join(entry.parentPath, entry.name)).split(sep).join('/'));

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
      const catalogChunk = (lang: string) =>
        Object.keys(bundle).find((f) => new RegExp(`^assets/${lang.slice(0, 2)}-[\\w-]+\\.js$`).test(f));
      for (const [i, page] of pages.entries()) {
        const chunk = catalogChunk(page.values.LANG ?? 'en');
        const preload = chunk ? `<link rel="modulepreload" href="/${chunk}" />\n  </head>` : '</head>';
        const source = fill(template, { ...page.values, CSP }).replace('</head>', preload);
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
      const shell = files.filter(
        (f) =>
          /^assets\/index-.*\.(js|css)$/.test(f) ||
          /^assets\/(fr|es|de|pt|ja|zh|ko)-[\w-]+\.js$/.test(f) ||
          /schibsted.*\.woff2$/.test(f),
      );
      const precache = [
        '/',
        ...pages.map((p) => `/${p.file.replace(/index\.html$/, '')}`),
        ...shell.map((f) => `/${f}`),
        '/manifest.webmanifest',
        '/favicon.svg',
        '/icon-192.png',
      ];
      // "Prepare every tool offline" fetches the rest: tool chunks, the engine, pdf.js and its data.
      const everything = [
        ...files.filter((f) => f.startsWith('assets/')).map((f) => `/${f}`),
        ...publicFiles('pdfjs'),
        '/icon-512.png',
      ].filter((f) => !precache.includes(f));
      const version = createHash('sha256').update(files.sort().join()).digest('hex').slice(0, 12);
      if (DESKTOP) return;
      const all = [...new Set([...precache, ...everything])];
      const bytes = all.reduce((sum, url) => {
        const item = bundle[url.slice(1)];
        if (item) return sum + (item.type === 'chunk' ? Buffer.byteLength(item.code) : item.source.length);
        try {
          return sum + statSync(join('public', url)).size;
        } catch {
          return sum; // Page routes like /fr/ are emitted from the template, not files on disk yet.
        }
      }, 0);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: serviceWorker(version, [...new Set(precache)], [...new Set(everything)], bytes),
      });
    },
  };
}

function serviceWorker(version: string, precache: string[], rest: string[], bytes: number): string {
  return `// Offline support. Only StayPDF's own files are cached: documents never go through here.
const CACHE = 'staypdf-${version}';
const PRECACHE = ${JSON.stringify(precache)};
const REST = ${JSON.stringify(rest)};
const FULL = '/__offline-all';
const BYTES = ${bytes};

async function previousCaches() {
  const keys = await caches.keys();
  return Promise.all(keys.filter((k) => k.startsWith('staypdf-') && k !== CACHE).map((k) => caches.open(k)));
}

// Reuses a file from an older cache when its hashed name has not changed.
async function store(cache, url, old) {
  if (await cache.match(url, { ignoreVary: true })) return;
  for (const previous of old) {
    const hit = await previous.match(url, { ignoreVary: true });
    if (hit) return cache.put(url, hit);
  }
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(url + ' ' + response.status);
  await cache.put(url, response);
}

async function storeAll(urls, onProgress) {
  const cache = await caches.open(CACHE);
  const old = await previousCaches();
  let done = 0;
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(urls.slice(i, i + 6).map((url) => store(cache, url, old).then(() => onProgress(++done, urls.length))));
  }
  return cache;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const old = await previousCaches();
    const wasFull = (await Promise.all(old.map((c) => c.match(FULL)))).some(Boolean);
    const cache = await storeAll(wasFull ? [...PRECACHE, ...REST] : PRECACHE, () => {});
    if (wasFull) await cache.put(FULL, new Response('1'));
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('staypdf-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (event) => {
  const reply = (message) => event.source && event.source.postMessage(message);
  if (event.data === 'skipWaiting') self.skipWaiting();
  if (event.data === 'offlineStatus') {
    event.waitUntil(caches.open(CACHE).then((c) => c.match(FULL)).then((hit) => reply({ type: 'offline', ready: Boolean(hit), bytes: BYTES })));
  }
  if (event.data === 'offlineAll') {
    event.waitUntil(
      storeAll([...PRECACHE, ...REST], (done, total) => reply({ type: 'offline', done, total }))
        .then((cache) => cache.put(FULL, new Response('1')))
        .then(() => reply({ type: 'offline', ready: true }))
        .catch(() => reply({ type: 'offline', failed: true })),
    );
  }
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || caches.match('/', { ignoreVary: true }))));
    return;
  }
  const cacheable = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/pdfjs/') || url.pathname.startsWith('/fonts/');
  if (!cacheable) return;
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request).then((response) => {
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
  define: { __DESKTOP__: JSON.stringify(DESKTOP) },
  server: { port: 5173 },
});
