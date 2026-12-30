/** To add a language: one JSON file next to this one, and one line here. */
export const LOCALES = {
  en: { name: 'English', tag: 'en', og: 'en_US' },
  fr: { name: 'Français', tag: 'fr', og: 'fr_FR' },
  es: { name: 'Español', tag: 'es', og: 'es_ES' },
  pt: { name: 'Português (Brasil)', tag: 'pt-BR', og: 'pt_BR' },
  de: { name: 'Deutsch', tag: 'de', og: 'de_DE' },
  ru: { name: 'Русский', tag: 'ru', og: 'ru_RU' },
  zh: { name: '简体中文', tag: 'zh-Hans', og: 'zh_CN' },
  ja: { name: '日本語', tag: 'ja', og: 'ja_JP' },
  ko: { name: '한국어', tag: 'ko', og: 'ko_KR' },
} as const;

export type Locale = keyof typeof LOCALES;
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_CODES = Object.keys(LOCALES) as Locale[];

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(LOCALES, value);
}
