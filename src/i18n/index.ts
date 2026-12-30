import type en from './en.json';
import { LOCALES, type Locale } from './locales';

export * from './locales';

export type Key = keyof typeof en;
export type Messages = Record<Key, string>;
/** Keys that exist as `<base>.one` and `<base>.other`. A language may add `.few`, as Russian does. */
export type PluralKey = {
  [K in Key]: K extends `${infer Base}.one` ? (`${Base}.other` extends Key ? Base : never) : never;
}[Key];

const loaders = import.meta.glob<{ default: Messages }>('./*.json');
const catalogs = new Map<Locale, Messages>();

/** Only the language on screen is downloaded. */
export async function loadCatalog(locale: Locale): Promise<void> {
  if (catalogs.has(locale)) return;
  const load = loaders[`./${locale}.json`];
  if (!load) throw new Error(`no catalog for ${locale}`);
  catalogs.set(locale, (await load()).default);
}

export type Vars = Record<string, string | number>;

export interface Translate {
  (key: Key, vars?: Vars): string;
  plural: (key: PluralKey, count: number, vars?: Vars) => string;
}

export function createTranslator(locale: Locale, messages: Messages): Translate {
  const { tag } = LOCALES[locale];
  const numbers = new Intl.NumberFormat(tag);
  const rules = new Intl.PluralRules(tag);
  const translate = (key: Key, vars?: Vars) => {
    const text = messages[key];
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
      const value = vars[name];
      if (value === undefined) return whole;
      return typeof value === 'number' ? numbers.format(value) : value;
    });
  };
  return Object.assign(translate, {
    plural: (key: PluralKey, count: number, vars?: Vars) => {
      const form = `${key}.${rules.select(count)}`;
      return translate((form in messages ? form : `${key}.other`) as Key, { ...vars, count });
    },
  });
}

export function translator(locale: Locale): Translate {
  const messages = catalogs.get(locale);
  if (!messages) throw new Error(`catalog ${locale} is not loaded`);
  return createTranslator(locale, messages);
}

export function formatSize(bytes: number, locale: Locale): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(LOCALES[locale].tag, {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit < 2 ? 0 : 1,
  }).format(value);
}
