import en from './src/locales/en.json' with { type: 'json' };
import fr from './src/locales/fr.json' with { type: 'json' };
import es from './src/locales/es.json' with { type: 'json' };
import de from './src/locales/de.json' with { type: 'json' };
import pt from './src/locales/pt.json' with { type: 'json' };
import ja from './src/locales/ja.json' with { type: 'json' };
import zh from './src/locales/zh.json' with { type: 'json' };
import ko from './src/locales/ko.json' with { type: 'json' };

export const SITE_URL = (process.env.SITE_URL ?? 'https://staypdf.vercel.app').replace(/\/$/, '');
const catalogs = { en, fr, es, de, pt, ja, zh, ko } as const;
type Locale = keyof typeof catalogs;
const LOCALES = Object.keys(catalogs) as Locale[];
const TOOLS = ['edit', 'sign', 'compress', 'merge', 'organize', 'redact', 'protect'] as const;
const OG_LOCALE: Record<Locale, string> = {
  en: 'en_US',
  fr: 'fr_FR',
  es: 'es_ES',
  de: 'de_DE',
  pt: 'pt_BR',
  ja: 'ja_JP',
  zh: 'zh_CN',
  ko: 'ko_KR',
};
const LANG_TAG: Record<Locale, string> = {
  en: 'en',
  fr: 'fr',
  es: 'es',
  de: 'de',
  pt: 'pt-BR',
  ja: 'ja',
  zh: 'zh-Hans',
  ko: 'ko',
};

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const path = (locale: Locale, tool: string | null) =>
  `${locale === 'en' ? '/' : `/${locale}/`}${tool ? `${tool}/` : ''}`;

export interface SeoPage {
  file: string;
  url: string;
  values: Record<string, string>;
}

export function seoPages(): SeoPage[] {
  const pages: SeoPage[] = [];
  for (const locale of LOCALES) {
    const m = catalogs[locale] as Record<string, string>;
    for (const tool of [null, ...TOOLS]) {
      const id = tool ?? 'home';
      const url = SITE_URL + path(locale, tool);
      const title = m[`seo.${id}.title`] ?? '';
      const description = m[`seo.${id}.description`] ?? '';
      const alternates = [
        ...LOCALES.map((l) => `<link rel="alternate" hreflang="${LANG_TAG[l]}" href="${SITE_URL}${path(l, tool)}" />`),
        `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${path('en', tool)}" />`,
      ].join('\n    ');
      const jsonld = {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: tool ? `StayPDF – ${m[`tool.${tool}.name`]}` : 'StayPDF',
        url,
        description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true,
        inLanguage: LANG_TAG[locale],
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        license: 'https://opensource.org/licenses/MIT',
      };
      pages.push({
        file: `${path(locale, tool).slice(1)}index.html`,
        url,
        values: {
          SEO_TITLE: escape(title),
          SEO_DESCRIPTION: escape(description),
          SEO_URL: url,
          SEO_ALTERNATES: alternates,
          SEO_OG_LOCALE: OG_LOCALE[locale],
          SEO_JSONLD: JSON.stringify(jsonld).replace(/</g, '\\u003c'),
          SEO_H1: escape(tool ? (m[`tool.${tool}.name`] ?? '') : (m['home.title'] ?? '')),
          SITE_URL,
          LANG: LANG_TAG[locale],
          NOSCRIPT: escape(m['app.noscript'] ?? ''),
        },
      });
    }
  }
  return pages;
}

export function fill(html: string, values: Record<string, string>): string {
  return html
    .replace(/%(\w+)%/g, (whole, key: string) => values[key] ?? whole)
    .replace('<html lang="en">', `<html lang="${values.LANG ?? 'en'}">`);
}
