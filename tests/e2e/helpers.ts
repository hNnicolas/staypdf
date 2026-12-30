import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Download, type Page } from '@playwright/test';

export { expect };
export const fixture = (name: string) => new URL(`../fixtures/${name}`, import.meta.url).pathname;

/**
 * Watches every test: the site only reads its own files, sends nothing, and never names a document
 * in an address. Errors in the console, security policy included, also fail the test.
 */
export const test = base.extend<{ watch: void }>({
  watch: [
    async ({ context, baseURL }, use) => {
      const problems: string[] = [];
      const names = ['pdf', 'docx', 'jpg', 'png'].flatMap((type) => [
        `photos.${type}`,
        `secret.${type}`,
        `paper.${type}`,
      ]);
      context.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol === 'blob:' || url.protocol === 'data:') return;
        if (url.origin !== baseURL) problems.push(`outside: ${request.url()}`);
        if (request.method() !== 'GET' || request.postData()) problems.push(`sent: ${request.url()}`);
        if (url.search || names.some((name) => url.pathname.includes(name))) problems.push(`named: ${request.url()}`);
      });
      context.on('weberror', (error) => problems.push(`error: ${error.error().message}`));
      context.on('console', (message) => {
        const missingPage = /404/.test(message.text()) && message.page()?.url().includes('/nope');
        if (message.type() === 'error' && !missingPage) problems.push(`console: ${message.text()}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Nothing sticks out of the screen sideways. */
export async function expectFits(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, page.url()).toBeLessThanOrEqual(0);
}

export async function choose(page: Page, file: string) {
  await page.locator('input[type=file]').first().setInputFiles(fixture(file));
}

export async function openTool(page: Page, address: string, file: string) {
  await page.goto(address);
  await choose(page, file);
}

export async function download(page: Page): Promise<{ name: string; bytes: Buffer; path: string }> {
  const [file]: [Download, void] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /^(Download|Télécharger) / }).click(),
  ]);
  const path = await file.path();
  return { name: file.suggestedFilename(), bytes: readFileSync(path), path };
}

export const pdftotext = (path: string) => execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8' });
export const pdfinfo = (path: string) => execFileSync('pdfinfo', ['-box', path], { encoding: 'utf8' });

/** 300 x 200, left half red and right half transparent. */
export async function drawing(page: Page, type: string): Promise<Buffer> {
  const base64 = await page.evaluate((format) => {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 200;
    const context = canvas.getContext('2d');
    if (!context) return '';
    context.fillStyle = '#d00000';
    context.fillRect(0, 0, 150, 200);
    return canvas.toDataURL(format).split(',')[1] ?? '';
  }, type);
  return Buffer.from(base64, 'base64');
}

export const add = (page: Page, files: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0]) =>
  page.locator('input[type=file][multiple]').setInputFiles(files);
export const png = (name: string, buffer: Buffer) => ({ name, mimeType: 'image/png', buffer });
export const entries = (path: string) => execFileSync('unzip', ['-Z1', path], { encoding: 'utf8' }).trim().split('\n');
