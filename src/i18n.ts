import en from './locales/en.json';

export type Key = keyof typeof en;
export type Messages = Record<Key, string>;
export const LOCALES = ['en', 'fr', 'es', 'de', 'pt', 'ja', 'zh', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];

// Only English ships in the main bundle; a catalog missing a key fails to compile here.
const loaders: Record<Exclude<Locale, 'en'>, () => Promise<{ default: Messages }>> = {
  fr: () => import('./locales/fr.json'),
  es: () => import('./locales/es.json'),
  de: () => import('./locales/de.json'),
  pt: () => import('./locales/pt.json'),
  ja: () => import('./locales/ja.json'),
  zh: () => import('./locales/zh.json'),
  ko: () => import('./locales/ko.json'),
};
const loaded = new Map<Locale, Messages>([['en', en]]);

export async function loadCatalog(locale: Locale): Promise<void> {
  if (locale === 'en' || loaded.has(locale)) return;
  loaded.set(locale, (await loaders[locale]()).default);
}

export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  de: 'Deutsch',
  pt: 'Português (Brasil)',
  ja: '日本語',
  zh: '简体中文',
  ko: '한국어',
};

// BCP 47 tags for lang attributes and Intl; URLs keep the short code.
export const LANG_TAGS: Record<Locale, string> = {
  en: 'en',
  fr: 'fr',
  es: 'es',
  de: 'de',
  pt: 'pt-BR',
  ja: 'ja',
  zh: 'zh-Hans',
  ko: 'ko',
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

export function translator(locale: Locale): Translate {
  const messages = loaded.get(locale) ?? en;
  const numbers = new Intl.NumberFormat(LANG_TAGS[locale]);
  return (key, vars) => {
    const text = messages[key] ?? en[key];
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = vars[name];
      if (value === undefined) return `{${name}}`;
      return typeof value === 'number' ? numbers.format(value) : value;
    });
  };
}

export function formatSize(bytes: number, locale: Locale): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(LANG_TAGS[locale], {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit < 2 ? 0 : 1,
  }).format(value);
}
