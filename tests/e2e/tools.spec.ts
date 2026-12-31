import { execFileSync } from 'node:child_process';
import { download, expect, expectAccessible, expectFits, openTool, pdfinfo, pdftotext, test } from './helpers';

test('sign: type a name, place it with the keyboard, on every page', async ({ page }) => {
  await openTool(page, '/en/sign/', 'three-pages.pdf');
  await page.getByText('Type', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Jordan Sample');
  await expect(page.getByRole('checkbox', { name: 'Remember it on this device' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Place on the page' }).click();
  const placed = page.getByRole('group', { name: 'Signature, page 1' });
  await expect(placed).toBeFocused();
  const before = await placed.boundingBox();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Shift+ArrowRight');
  const after = await placed.boundingBox();
  expect(after?.y).toBeLessThan(before?.y ?? 0);
  expect(after?.width).toBeGreaterThan(before?.width ?? 0);
  await page.getByRole('button', { name: /^Put on every page/ }).click();
  await expect(page.getByRole('list', { name: 'Placed on the document' }).getByRole('listitem')).toHaveCount(3);
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('This is a visual signature, without a certificate.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const { name, path } = await download(page);
  expect(name).toBe('three-pages-signed.pdf');
  expect(pdftotext(path)).toContain('Page number 3');
  expect(pdfinfo(path)).toMatch(/Pages:\s+3/);
});

test('sign: draw, remember, then erase', async ({ page }) => {
  await openTool(page, '/en/sign/', 'rotated.pdf');
  const pad = page.locator('.pad-draw');
  const box = await pad.boundingBox();
  if (!box) throw new Error('no pad');
  await page.getByLabel('Remember it on this device').check();
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 80, { steps: 6 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Place on the page' }).click();
  await expect(page.getByRole('group', { name: 'Signature, page 1' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('staypdf-signature'))).not.toBeNull();
  await page.getByRole('button', { name: 'Erase the saved signature' }).click();
  expect(await page.evaluate(() => localStorage.getItem('staypdf-signature'))).toBeNull();
});

test('compress: photos get lighter, the text stays', async ({ page }) => {
  await openTool(page, '/en/compress/', 'photos.pdf');
  await expect(page.getByRole('radio', { name: /^Balanced/ })).toBeChecked();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Make lighter' }).click();
  await expect(page.getByText(/505 kB before, \d+ kB now: \d+% lighter/)).toBeVisible();
  const { name, bytes, path } = await download(page);
  expect(name).toBe('photos-light.pdf');
  expect(bytes.length).toBeLessThan(300_000);
  expect(pdftotext(path)).toContain('Holiday photo 2');
  expect(pdfinfo(path)).toMatch(/Pages:\s+2/);
});

test('compress: without a gain, the original is recommended', async ({ page }) => {
  await openTool(page, '/en/compress/', 'chrome.pdf');
  await page.getByRole('button', { name: 'Make lighter' }).click();
  await page.getByRole('button', { name: 'Do something else with this file' }).click();
  await page.getByRole('link', { name: /^Make lighter/ }).click();
  await page.getByText('Best quality').click();
  await page.getByRole('button', { name: 'Make lighter' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This PDF is already light');
  await page.getByRole('button', { name: 'Try another setting' }).click();
  await expect(page.getByRole('radio', { name: /^Best quality/ })).toBeChecked();
});

test('convert: a real Word document with the text', async ({ page }) => {
  await openTool(page, '/fr/convert/', 'accents.pdf');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Convertir en Word');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Convertir', exact: true }).click();
  const { name, path } = await download(page);
  expect(name).toBe('accents.docx');
  const xml = execFileSync('unzip', ['-p', path, 'word/document.xml'], { encoding: 'utf8' });
  expect(xml.replace(/<[^>]+>/g, '')).toContain('Besançon');
});

test('convert: a scan is announced', async ({ page }) => {
  await openTool(page, '/en/convert/', 'scan.pdf');
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  await expect(page.getByText('No text was found')).toBeVisible({ timeout: 30_000 });
});

test('crop: margins on every page', async ({ page }) => {
  await openTool(page, '/en/crop/', 'three-pages.pdf');
  await page.getByLabel('Top').fill('50');
  await page.getByLabel('Left').fill('20');
  await expect(page.getByRole('group', { name: 'Area to keep' })).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await expect(page.getByText('hidden, not erased')).toBeVisible();
  const { path } = await download(page);
  // 20 mm and 50 mm are 56.7 and 141.7 points.
  expect(pdfinfo(path)).toMatch(/CropBox:\s+56\.69\s+0\.00\s+595\.00\s+700\.27/);
});

test('crop: pull a corner', async ({ page }) => {
  await openTool(page, '/en/crop/', 'secret.pdf');
  const corner = page.locator('[data-handle="nw"]');
  await corner.scrollIntoViewIfNeeded();
  const box = await corner.boundingBox();
  if (!box) throw new Error('no corner');
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 80, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByLabel('Left')).not.toHaveValue('0');
  await expect(page.getByLabel('Right')).toHaveValue('0');
  await expect(page.getByLabel('Bottom')).toHaveValue('0');
});

test('a long document opens quickly on any page', async ({ page }) => {
  await openTool(page, '/en/sign/', 'long.pdf');
  await expect(page.getByText('Page 1 of 120')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('img', { name: 'Page 2' })).toBeVisible();
});

test('sign: help says when a drawn signature is not enough', async ({ page }) => {
  await page.goto('/fr/sign/');
  await page.getByText('De quelle signature avez-vous besoin ?').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('StayPDF ne peut pas le faire.')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Goodflag Community/ })).toHaveAttribute('rel', 'noreferrer');
  await expectAccessible(page);
  await expectFits(page);
  await openTool(page, '/en/sign/', 'three-pages.pdf');
  await expect(page.getByRole('heading', { name: 'Add your signature' })).toBeVisible();
  await page.getByText('Which signature do you need?').click();
  await expect(page.getByRole('link', { name: /^Official list/ })).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
});
