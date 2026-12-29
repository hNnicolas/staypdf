import { expect, test } from '@playwright/test';
import { downloaded, expectAccessible, fixture, guardNetwork, openTool, pdfinfo, pdftotext } from './helpers';

test('compress makes a photo PDF smaller and keeps its text', async ({ page }) => {
  const outside = guardNetwork(page);
  await openTool(page, '/compress/', 'photos.pdf');
  await page.getByLabel(/As small as possible/).check();
  await page.getByRole('button', { name: 'Compress', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible();
  await expectAccessible(page);
  const { bytes, path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(bytes.length).toBeLessThan(400_000);
  expect(pdftotext(path)).toContain('Holiday photo 2');
  expect(outside).toEqual([]);
});

test('merge joins two files in the chosen order', async ({ page }) => {
  await page.goto('/merge/');
  await page.locator('input[type=file]').setInputFiles([fixture('secret.pdf'), fixture('three-pages.pdf')]);
  await page.getByRole('button', { name: /Move up: three-pages.pdf/ }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Merge 2 files' }).click();
  const { path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  const text = pdftotext(path);
  expect(pdfinfo(path)).toMatch(/Pages:\s+4/);
  expect(text.indexOf('Page number 1')).toBeLessThan(text.indexOf('Account holder'));
});

test('organize removes and rotates pages with buttons only', async ({ page }) => {
  await openTool(page, '/organize/', 'three-pages.pdf');
  await page.getByRole('button', { name: 'Remove: Page 2' }).click();
  await page.getByRole('button', { name: 'Rotate: Page 3' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save' }).click();
  const { path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdfinfo(path)).toMatch(/Pages:\s+2/);
  expect(pdftotext(path)).not.toContain('Page number 2');
});

test('protect, then unlock with the password', async ({ page }) => {
  await openTool(page, '/protect/', 'secret.pdf');
  await page.getByLabel('New password').fill('blue-river-42');
  await page.getByLabel('Type it again').fill('blue-river-42');
  await page.getByRole('button', { name: 'Protect' }).click();
  const locked = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdftotext(locked.path, 'blue-river-42')).toContain('Account holder');
  expect(() => pdftotext(locked.path)).toThrow();

  await page.getByRole('button', { name: 'Start over' }).click();
  await page.locator('input[type=file]').setInputFiles(locked.path);
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('alert')).toContainText('not right');
  await page.getByLabel('Password', { exact: true }).fill('blue-river-42');
  await page.getByRole('button', { name: 'Open' }).click();
  await page.getByRole('button', { name: 'Remove the password' }).click();
  const open = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdfinfo(open.path)).toMatch(/Encrypted:\s+no/);
});

test('redact removes the text under the box from the file', async ({ page }) => {
  await openTool(page, '/redact/', 'secret.pdf');
  const overlay = page.locator('.overlay-draw');
  await expect(overlay).toBeVisible();
  const box = await overlay.boundingBox();
  if (!box) throw new Error('no page');
  const s = box.width / 595;
  // The IBAN line is at y = 842 - 732 points from the top.
  await page.mouse.move(box.x + 60 * s, box.y + 95 * s);
  await page.mouse.down();
  await page.mouse.move(box.x + 560 * s, box.y + 120 * s, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole('group', { name: 'Box 1' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Black out and save' }).click();
  const { bytes, path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdftotext(path)).not.toContain('IBAN');
  expect(bytes.toString('latin1')).not.toContain('IBAN');
});

test('sign with a typed name, placed with the keyboard', async ({ page }) => {
  await openTool(page, '/sign/', 'three-pages.pdf');
  await page.getByText('Type', { exact: true }).click();
  await page.getByLabel('Your name').fill('Jordan Sample');
  await expect(page.getByText('Signature ready')).toBeVisible();
  await page.getByRole('button', { name: 'Place here' }).click();
  const placed = page.getByRole('group', { name: 'Signature 1, page 1' });
  await placed.focus();
  await page.keyboard.press('ArrowUp');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save the signed PDF' }).click();
  await expect(page.getByText('not a certified electronic signature')).toBeVisible();
  const { path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdftotext(path)).toContain('Page number 1');
  expect(pdfinfo(path)).toMatch(/Pages:\s+3/);
});

test('a file that is not a PDF gets a clear message', async ({ page }) => {
  await page.goto('/compress/');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('not a PDF');
});
