// Turns the build into one complete HTML page per address, plus the sitemap and the service worker.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type * as Entry from '../src/entry-server.tsx';
import { serviceWorker } from './service-worker.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const ssr = join(root, 'node_modules/.staypdf-ssr');
const { FAQ, INFO_PAGES, LOCALES, LOCALE_CODES, TOOLS, pathFor, render, site } = (await import(
  pathToFileURL(join(ssr, 'entry-server.js')).href
)) as typeof Entry;

type Locale = (typeof LOCALE_CODES)[number];
type PageId = Parameters<typeof pathFor>[1];
interface Chunk {
  file: string;
  css?: string[];
  imports?: string[];
}

const template = readFileSync(join(dist, 'index.html'), 'utf8');
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8')) as Record<string, Chunk>;
rmSync(join(dist, '.vite'), { recursive: true });

const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => `/${relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/')}`)
  .sort();
const uiFonts = files.filter((file) => /schibsted-grotesk-latin-[47]00-normal.*\.woff2$/.test(file));
const catalog = (locale: Locale) => `/${manifest[`src/i18n/${locale}.json`]?.file}`;

// Also sent as a header by vercel.json; the tag protects copies hosted elsewhere.
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const url = (locale: Locale, page: PageId) => site.url + pathFor(locale, page);

type Translate = Awaited<ReturnType<typeof render>>['t'];

/** Describes only what the page shows. */
function structuredData(locale: Locale, page: PageId, t: Translate): object | undefined {
  if (page === 'home') {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: site.name,
      url: url(locale, page),
      description: t('seo.home.description'),
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      inLanguage: LOCALES[locale].tag,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    };
  }
  if (page === 'questions') {
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: LOCALES[locale].tag,
      mainEntity: FAQ.map((id) => ({
        '@type': 'Question',
        name: t(`faq.${id}.q`),
        acceptedAnswer: { '@type': 'Answer', text: t(`faq.${id}.a`) },
      })),
    };
  }
  return undefined;
}

function head(locale: Locale, page: PageId, t: Translate): string {
  const title = escape(t(`seo.${page}.title`));
  const description = escape(t(`seo.${page}.description`));
  const data = structuredData(locale, page, t);
  const found = page !== 'notFound';
  return [
    `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
    '<meta name="referrer" content="no-referrer" />',
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    ...(found
      ? [
          `<link rel="canonical" href="${url(locale, page)}" />`,
          ...LOCALE_CODES.map(
            (code) => `<link rel="alternate" hreflang="${LOCALES[code].tag}" href="${url(code, page)}" />`,
          ),
          `<link rel="alternate" hreflang="x-default" href="${url('en', page)}" />`,
          '<meta property="og:type" content="website" />',
          `<meta property="og:site_name" content="${site.name}" />`,
          `<meta property="og:title" content="${title}" />`,
          `<meta property="og:description" content="${description}" />`,
          `<meta property="og:url" content="${url(locale, page)}" />`,
          `<meta property="og:locale" content="${LOCALES[locale].og}" />`,
          `<meta property="og:image" content="${site.url}/og-${locale}.png" />`,
          '<meta property="og:image:width" content="1200" />',
          '<meta property="og:image:height" content="630" />',
          `<meta property="og:image:alt" content="${escape(t('home.title'))}" />`,
          '<meta name="twitter:card" content="summary_large_image" />',
        ]
      : ['<meta name="robots" content="noindex" />']),
    ...uiFonts.map((file) => `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin />`),
    `<link rel="modulepreload" href="${catalog(locale)}" />`,
    // "<" would end the script early.
    ...(data ? [`<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`] : []),
  ].join('\n    ');
}

async function write(file: string, locale: Locale, page: PageId) {
  const { html, t } = await render({ locale, page });
  if (/ style="/.test(html)) throw new Error(`${file}: a style attribute would be refused by the security policy`);
  const out = template
    .replace('<html lang="en">', `<html lang="${LOCALES[locale].tag}">`)
    .replace('<!--head-->', () => head(locale, page, t))
    .replace('<!--app-->', () => html);
  const path = join(dist, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, out);
}

const pages: PageId[] = ['home', ...TOOLS, ...INFO_PAGES];
const addresses: string[] = [];
for (const locale of LOCALE_CODES) {
  for (const page of pages) {
    const address = pathFor(locale, page);
    await write(`${address}index.html`, locale, page);
    addresses.push(address);
  }
}
await write('index.html', 'en', 'home');
await write('404.html', 'en', 'notFound');

const links = (page: PageId) =>
  LOCALE_CODES.map(
    (code) => `<xhtml:link rel="alternate" hreflang="${LOCALES[code].tag}" href="${url(code, page)}"/>`,
  ).join('');
writeFileSync(
  join(dist, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...LOCALE_CODES.flatMap((locale) =>
      pages.map((page) => `<url><loc>${url(locale, page)}</loc>${links(page)}</url>`),
    ),
    '</urlset>',
    '',
  ].join('\n'),
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);

if (!manifest['index.html']) throw new Error('no entry in the manifest');
/** What the entry needs to start, not what it may load later. */
function startFiles(key: string, found = new Set<string>()): Set<string> {
  const chunk = manifest[key];
  if (!chunk || found.has(`/${chunk.file}`)) return found;
  found.add(`/${chunk.file}`);
  for (const file of chunk.css ?? []) found.add(`/${file}`);
  for (const other of chunk.imports ?? []) startFiles(other, found);
  return found;
}
const shell = [
  '/',
  ...addresses,
  ...startFiles('index.html'),
  ...LOCALE_CODES.map(catalog),
  ...uiFonts,
  '/theme.js',
  '/favicon.svg',
  '/icon-192.png',
  '/manifest.webmanifest',
  '/offline.json',
];
// Licence texts have no extension: no tool reads them, and the host redirects their address.
const assets = files.filter((file) => /^\/(assets|pdfjs)\/.*\.\w+$/.test(file) && !shell.includes(file));
const sizes = assets.map((file) => ({ url: file, size: statSync(join(dist, file)).size }));
writeFileSync(join(dist, 'offline.json'), JSON.stringify(sizes.sort((a, b) => b.size - a.size)));
const version = createHash('sha256');
for (const address of ['/', ...addresses]) version.update(readFileSync(join(dist, address, 'index.html')));
version.update(files.join());
writeFileSync(join(dist, 'sw.js'), serviceWorker({ version: version.digest('hex').slice(0, 12), shell, assets }));
rmSync(ssr, { recursive: true });
console.log(`${addresses.length + 2} pages written`);
