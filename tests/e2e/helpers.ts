import AxeBuilder from '@axe-core/playwright';
import { expect, type Download, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const fixture = (name: string) => new URL(`../fixtures/${name}`, import.meta.url).pathname;

/** Fails the test if the page talks to anything but itself. */
export function guardNetwork(page: Page): string[] {
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'blob:' || url.protocol === 'data:') return;
    if (url.host !== 'localhost:4173') outside.push(request.url());
  });
  return outside;
}

export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

export async function openTool(page: Page, path: string, file: string) {
  await page.goto(path);
  await page.locator('input[type=file]').setInputFiles(fixture(file));
}

export async function downloaded(
  page: Page,
  click: () => Promise<void>,
): Promise<{ download: Download; bytes: Buffer; path: string }> {
  const [download] = await Promise.all([page.waitForEvent('download'), click()]);
  const path = await download.path();
  return { download, bytes: readFileSync(path), path };
}

export function pdftotext(path: string, password?: string): string {
  const args = password ? ['-upw', password] : [];
  return execFileSync('pdftotext', [...args, path, '-'], { encoding: 'utf8' });
}

export function pdfinfo(path: string): string {
  return execFileSync('pdfinfo', [path], { encoding: 'utf8' });
}
