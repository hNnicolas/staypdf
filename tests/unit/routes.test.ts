import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LOCALE_CODES } from '../../src/i18n';
import { INFO_PAGES, TOOLS, pathFor } from '../../src/routes';

const { redirects } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  redirects: { source: string; destination: string }[];
};
const rules = redirects.map(({ source, destination }) => ({
  from: new RegExp(`^${source.replace(/:\w+(\([^)]*\))/g, '$1')}$`),
  destination,
}));

it('no page is hidden by a redirect of an old address', () => {
  for (const locale of LOCALE_CODES) {
    for (const page of ['home', ...TOOLS, ...INFO_PAGES] as const) {
      const path = pathFor(locale, page);
      expect(rules.find(({ from }) => from.test(path))?.destination, path).toBeUndefined();
    }
  }
  expect(rules.some(({ from }) => from.test('/fr/merge/'))).toBe(true);
});
