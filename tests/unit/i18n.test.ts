import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOCALES, LOCALE_CODES, formatSize, loadCatalog, translator, type Messages } from '../../src/i18n';
import en from '../../src/i18n/en.json';
import { parsePath, pathFor } from '../../src/routes';

const catalogs = import.meta.glob<Messages>('../../src/i18n/*.json', { eager: true, import: 'default' });
const catalog = (locale: string) => catalogs[`../../src/i18n/${locale}.json`] as Messages;
const placeholders = (text = '') => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('catalogs', () => {
  it('there is one file per declared language', () => {
    const files = readdirSync(new URL('../../src/i18n', import.meta.url)).filter((file) => file.endsWith('.json'));
    expect(files.map((file) => file.replace('.json', '')).sort()).toEqual([...LOCALE_CODES].sort());
  });

  for (const locale of LOCALE_CODES) {
    it(`${locale} has every text, with the same placeholders as English`, () => {
      const texts = catalog(locale) as Record<string, string>;
      const extra = Object.keys(texts).filter((key) => !(key in en));
      const { pluralCategories } = new Intl.PluralRules(LOCALES[locale].tag).resolvedOptions();
      if (!pluralCategories.includes('few')) expect(extra).toEqual([]);
      for (const key of extra) expect(`${key.replace(/\.few$/, '')}.other` in en, key).toBe(true);
      for (const [key, text] of Object.entries(en)) {
        // "One" also covers 21 in Russian: its number is written.
        const found = placeholders(texts[key]).filter((name) => !(key.endsWith('.one') && name === 'count'));
        expect(found, `${locale} ${key}`).toEqual(placeholders(text));
        expect(texts[key]?.trim(), `${locale} ${key}`).not.toBe('');
      }
    });

    it(`${locale} search titles and descriptions are not cut by search engines`, () => {
      for (const [key, text] of Object.entries(catalog(locale))) {
        if (/^seo\..*\.title$/.test(key)) expect(text.length, key).toBeLessThanOrEqual(65);
        if (/^seo\..*\.description$/.test(key)) expect(text.length, key).toBeLessThanOrEqual(160);
      }
    });
  }

  it('French punctuation never starts a line', () => {
    for (const [key, text] of Object.entries(catalog('fr'))) expect(text, key).not.toMatch(/ [:;!?»%]|« /);
  });
});

describe('translator', () => {
  it('fills in values and plurals the way each language writes them', async () => {
    await Promise.all(LOCALE_CODES.map(loadCatalog));
    const [english, french] = [translator('en'), translator('fr')];
    expect(english.plural('file.summary', 1, { name: 'a.pdf' })).toBe('a.pdf, 1 page');
    expect(english.plural('file.summary', 1200, { name: 'a.pdf' })).toBe('a.pdf, 1,200 pages');
    expect(french.plural('file.summary', 1200, { name: 'a.pdf' })).toMatch(/^a\.pdf, 1\s200 pages$/);
    const pages = [1, 3, 5, 21].map((count) => translator('ru').plural('scan.pages', count));
    expect(pages).toEqual(['1 страница', '3 страницы', '5 страниц', '21 страница']);
    expect(translator('ja').plural('scan.pages', 1)).toBe('1 ページ');
    expect(formatSize(2_500_000, 'en')).toBe('2.5 MB');
    expect(formatSize(2_500_000, 'fr')).toMatch(/^2,5\sMo$/);
  });
});

describe('addresses', () => {
  it('round-trip', () => {
    for (const locale of LOCALE_CODES) {
      expect(parsePath(pathFor(locale, 'sign'))).toEqual({ locale, page: 'sign' });
      expect(parsePath(pathFor(locale, 'home'))).toEqual({ locale, page: 'home' });
    }
    expect(parsePath('/')).toEqual({ locale: 'en', page: 'home' });
  });

  it('unknown ones are not found', () => {
    expect(parsePath('/fr/nope/')).toEqual({ locale: 'fr', page: 'notFound' });
    expect(parsePath('/en/sign/more/')).toEqual({ locale: 'en', page: 'notFound' });
    expect(parsePath('/constructor/')).toEqual({ locale: 'en', page: 'notFound' });
    expect(Object.keys(LOCALES)).toEqual(LOCALE_CODES);
  });
});
