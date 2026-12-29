/** To add a language: one JSON file next to this one, and one line here. */
export const LOCALES = {
  en: { name: 'English', tag: 'en', og: 'en_US' },
  fr: { name: 'Français', tag: 'fr', og: 'fr_FR' },
} as const;

export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_CODES = Object.keys(LOCALES) as Locale[];

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(LOCALES, value);
}
