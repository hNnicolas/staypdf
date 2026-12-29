import { describe, expect, it } from 'vitest';
import en from '../../src/locales/en.json';
import fr from '../../src/locales/fr.json';
import { formatSize, translator } from '../../src/i18n';
import { parsePath, pathFor } from '../../src/routes';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('catalogs', () => {
  it('have the same keys and placeholders as English', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    for (const [key, text] of Object.entries(en)) {
      expect(placeholders((fr as Record<string, string>)[key] ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('keep search titles and descriptions within search engine limits', () => {
    for (const catalog of [en, fr]) {
      for (const [key, text] of Object.entries(catalog)) {
        if (key.endsWith('.title') && key.startsWith('seo.')) expect(text.length, key).toBeLessThanOrEqual(70);
        if (key.endsWith('.description') && key.startsWith('seo.')) expect(text.length, key).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe('translator', () => {
  it('fills placeholders with localized numbers', () => {
    expect(translator('en')('file.pages', { count: 1200 })).toBe('1,200 pages');
    expect(translator('fr')('file.pages', { count: 1200 })).toMatch(/^1\s200 pages$/);
    expect(formatSize(2_500_000, 'en')).toBe('2.5 MB');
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
