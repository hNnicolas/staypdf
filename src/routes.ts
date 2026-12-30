import { DEFAULT_LOCALE, isLocale, type Locale } from './i18n/locales';

/** Tools that start from a PDF, in the order shown. */
export const PDF_TOOLS = [
  'edit',
  'fill',
  'sign',
  'organize',
  'compress',
  'convert',
  'to-images',
  'to-text',
  'crop',
] as const;
export const TOOLS = [...PDF_TOOLS, 'to-pdf', 'scan', 'images'] as const;
export const INFO_PAGES = ['questions', 'privacy', 'legal'] as const;

export type PdfToolId = (typeof PDF_TOOLS)[number];
export type ToolId = (typeof TOOLS)[number];
export type InfoPageId = (typeof INFO_PAGES)[number];
export type PageId = 'home' | 'notFound' | ToolId | InfoPageId;

export interface Route {
  locale: Locale;
  page: PageId;
}

const SLUGS: readonly string[] = [...TOOLS, ...INFO_PAGES];

export function isPdfTool(page: PageId): page is PdfToolId {
  return (PDF_TOOLS as readonly string[]).includes(page);
}

/** `/en/`, `/fr/sign/`. The bare `/` shows the default language. */
export function parsePath(pathname: string): Route {
  const [first, second, ...rest] = pathname.split('/').filter(Boolean);
  if (first === undefined) return { locale: DEFAULT_LOCALE, page: 'home' };
  if (!isLocale(first)) return { locale: DEFAULT_LOCALE, page: 'notFound' };
  if (second === undefined) return { locale: first, page: 'home' };
  const known = rest.length === 0 && SLUGS.includes(second);
  return { locale: first, page: known ? (second as PageId) : 'notFound' };
}

export function pathFor(locale: Locale, page: PageId): string {
  return page === 'home' || page === 'notFound' ? `/${locale}/` : `/${locale}/${page}/`;
}
