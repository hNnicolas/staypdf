import en from './locales/en.json';
import fr from './locales/fr.json';

export type Key = keyof typeof en;
export type Messages = Record<Key, string>;
export const LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

// A catalog missing a key fails to compile here.
const catalogs: Record<Locale, Messages> = { en, fr };

export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', fr: 'Français' };

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

export function translator(locale: Locale): Translate {
  const messages = catalogs[locale];
  const numbers = new Intl.NumberFormat(locale);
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
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit < 2 ? 0 : 1,
  }).format(value);
}
