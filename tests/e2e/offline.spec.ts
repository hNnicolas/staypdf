import type { Route } from '@playwright/test';
import { letter } from '../fixtures/office';
import { PDF_TOOLS } from '../../src/routes';
import { add, download, expect, expectAccessible, fixture, openTool, pdftotext, test } from './helpers';

// The recorder reads HEIC pictures again, which the security policy refuses.
test.use({ trace: 'off' });

test('offline: every tool works after "Save all the tools", even those never opened', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright cannot cut the network of a service worker in WebKit');
  test.setTimeout(120_000);
  await page.goto('/en/');
  const panel = page.getByRole('group', { name: 'Use all the tools without internet' });
  await panel.getByRole('button', { name: /^Save all the tools \(\d/ }).click();
  await expect(panel.getByText('All the tools are saved on this device.')).toBeVisible({ timeout: 60_000 });
  await expect(panel).toBeFocused();
  await expectAccessible(page);

  await context.setOffline(true);
  for (const tool of PDF_TOOLS) {
    const tab = await context.newPage();
    await openTool(tab, `/en/${tool}/`, 'membership.pdf');
    await expect(tab.getByText(/^membership\.pdf, 2 pages/)).toBeVisible();
  }

  await openTool(page, '/en/fill/', 'membership.pdf');
  await page.getByRole('textbox').first().fill('Zoé Дмитрий 山田');
  await page.getByRole('button', { name: 'Create the filled PDF' }).click();
  expect(pdftotext((await download(page)).path)).toContain('Дмитрий');

  await openTool(page, '/en/convert/', 'three-pages.pdf');
  await page.getByRole('button', { name: /^Convert/ }).click();
  expect((await download(page)).name).toBe('three-pages.docx');

  await page.goto('/en/to-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'letter.docx', mimeType: '', buffer: letter(['Bonjour 山田 안녕']) });
  expect(pdftotext((await download(page)).path)).toContain('Bonjour');

  await page.goto('/en/images/');
  await add(page, fixture('photo.heic'));
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  expect((await download(page)).name).toBe('photo.pdf');

  await page.goto('/ja/');
  await expect(page.getByText('すべてのツールがこの端末に保存されています。')).toBeVisible();
});

test('offline: the download can be stopped, and says when it fails', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot cut the network of a service worker in WebKit');
  await page.goto('/en/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const panel = page.getByRole('group', { name: 'Use all the tools without internet' });
  const save = panel.getByRole('button', { name: /^Save all the tools \(\d/ });
  await save.click();
  await panel.getByRole('button', { name: 'Cancel' }).click();
  await expect(save).toBeVisible();
  await context.setOffline(true);
  await save.click();
  await expect(panel.getByRole('alert')).toContainText('Not everything could be saved');
  await context.setOffline(false);
  await panel.getByRole('button', { name: /^Try again/ }).click();
  await expect(panel.getByText('All the tools are saved on this device.')).toBeVisible({ timeout: 30_000 });
  const cut = await page.evaluate(async () => {
    const files = (await (await fetch('/offline.json')).json()) as { url: string; size: number }[];
    const sizes = await Promise.all(files.map(async ({ url }) => (await (await caches.match(url))?.blob())?.size));
    return files.filter(({ size }, index) => sizes[index] !== size).map(({ url }) => url);
  });
  expect(cut).toEqual([]);
  // The host redirects addresses without an extension.
  const urls = await page.evaluate(async () => (await (await fetch('/offline.json')).json()) as { url: string }[]);
  expect(urls.filter(({ url }) => !/\.\w+$/.test(url))).toEqual([]);
});

test('offline: saving every tool works for someone who came before an update', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Playwright only replaces a service worker in Chromium');
  const older = async (route: Route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(/'staypdf-\w+'/, "'staypdf-older'")
      .replace(/const ASSETS = .*/, 'const ASSETS = new Set();');
    await route.fulfill({ response, body });
  };
  await context.route('**/sw.js', older);
  await page.goto('/en/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  expect(await page.evaluate(() => caches.keys())).toEqual(['staypdf-older']);

  await context.unroute('**/sw.js', older);
  await page.reload();
  const panel = page.getByRole('group', { name: 'Use all the tools without internet' });
  await panel.getByRole('button', { name: /^Save all the tools \(\d/ }).click();
  await expect(panel.getByText('All the tools are saved on this device.')).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => caches.keys())).not.toContain('staypdf-older');
});
