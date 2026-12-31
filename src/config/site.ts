import type { Locale } from '../i18n/locales';

/**
 * Everything that identifies this site. Values in [BRACKETS] are not known yet: they stay visible on
 * the page, and `pnpm build:release` (or a Vercel production build) fails while one is left.
 */
export const site = {
  name: 'StayPDF',
  url: 'https://staypdf.vercel.app',
  repository: 'https://github.com/hNnicolas/staypdf',
  publisher: 'Nicolas Huang',
  contactEmail: 'huang.nicolas1506@gmail.com',
  host: {
    name: 'Vercel Inc.',
    address: '440 N Barranca Ave #4133, Covina, CA 91723, USA',
    phone: '+1 559-288-7060',
    website: 'https://vercel.com',
  },
  /** Shown on the privacy and legal pages, ISO format. */
  updated: '2026-12-30',
} as const;

export const links = {
  download: `${site.repository}/archive/refs/heads/main.zip`,
  issues: `${site.repository}/issues`,
  license: `${site.repository}/blob/main/README.md#license`,
  notices: `${site.repository}/blob/main/THIRD_PARTY_NOTICES.md`,
  changelog: `${site.repository}/blob/main/CHANGELOG.md`,
} as const;

const SIGNATURE_SERVICES: Partial<Record<Locale, string>> = {
  fr: 'https://goodflag.community/',
  es: 'https://firmaelectronica.gob.es/',
  pt: 'https://www.gov.br/governodigital/pt-br/identidade/assinatura-eletronica',
};
const EU_PROVIDERS = 'https://eidas.ec.europa.eu/efda/trust-services/browse/eidas/tls';

/** Where to get a signature that proves who signs. */
export const signatureService = (locale: Locale) => SIGNATURE_SERVICES[locale] ?? EU_PROVIDERS;

export function missingValues(value: unknown = site, path = 'site'): string[] {
  if (typeof value === 'string') return /\[[A-Z_]+\]/.test(value) ? [`${path}: ${value}`] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => missingValues(child, `${path}.${key}`));
}
