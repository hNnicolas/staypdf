import { describe, expect, it } from 'vitest';
import en from '../../src/locales/en.json';
import fr from '../../src/locales/fr.json';
import es from '../../src/locales/es.json';
import de from '../../src/locales/de.json';
import pt from '../../src/locales/pt.json';
import ja from '../../src/locales/ja.json';
import zh from '../../src/locales/zh.json';
import ko from '../../src/locales/ko.json';
import { formatSize, loadCatalog, LOCALES, translator } from '../../src/i18n';

const others: Record<string, Record<string, string>> = { fr, es, de, pt, ja, zh, ko };
import { parsePath, pathFor } from '../../src/routes';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('catalogs', () => {
  it('cover every locale', () => {
    expect(Object.keys(others).sort()).toEqual(LOCALES.filter((l) => l !== 'en').sort());
  });

  for (const [locale, catalog] of Object.entries(others)) {
    it(`${locale} has the same keys and placeholders as English`, () => {
      expect(Object.keys(catalog).sort()).toEqual(Object.keys(en).sort());
      for (const [key, text] of Object.entries(en)) {
        expect(placeholders(catalog[key] ?? ''), `${locale} ${key}`).toEqual(placeholders(text));
        expect(catalog[key]?.trim(), `${locale} ${key}`).not.toBe('');
      }
    });
  }

  it('keep search titles and descriptions within search engine limits', () => {
    for (const catalog of [en, ...Object.values(others)]) {
      for (const [key, text] of Object.entries(catalog)) {
        if (key.endsWith('.title') && key.startsWith('seo.')) expect(text.length, key).toBeLessThanOrEqual(70);
        if (key.endsWith('.description') && key.startsWith('seo.')) expect(text.length, key).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe('translator', () => {
  it('fills placeholders with localized numbers', async () => {
    await Promise.all(LOCALES.map(loadCatalog));
    expect(translator('en')('file.pages', { count: 1200 })).toBe('1,200 pages');
    expect(translator('fr')('file.pages', { count: 1200 })).toMatch(/^1\s200 pages$/);
    expect(translator('fr')('edit.change')).toBe('1 ligne modifiée');
    expect(formatSize(2_500_000, 'en')).toBe('2.5 MB');
    expect(translator('de')('file.pages', { count: 1200 })).toBe('1.200 Seiten');
    expect(translator('ja')('edit.pageOf', { page: 2, total: 5 })).toBe('5 ページ中 2 ページ');
  });
});

describe('routes', () => {
  it('round-trips paths', () => {
    expect(parsePath('/fr/edit/')).toEqual({ locale: 'fr', tool: 'edit' });
    expect(parsePath('/')).toEqual({ locale: 'en', tool: null });
    expect(parsePath('/unknown/')).toEqual({ locale: 'en', tool: null });
    expect(pathFor('fr', 'sign')).toBe('/fr/sign/');
    expect(pathFor('en', null)).toBe('/');
  });
});
