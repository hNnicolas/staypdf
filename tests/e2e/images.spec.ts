import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  add,
  download,
  drawing,
  entries,
  expect,
  expectAccessible,
  expectFits,
  fixture,
  openTool,
  pdfinfo,
  png,
  test,
} from './helpers';

/** Size of a JPEG, and its first pixels, read by the browser. */
const inspect = (page: Page, bytes: Buffer, type: string) =>
  page.evaluate(
    async ([base64, format]) => {
      const image = new Image();
      image.src = `data:${format};base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(image, 0, 0);
      const at = (x: number, y: number) => [...(context?.getImageData(x, y, 1, 1).data ?? [])];
      return { width: canvas.width, height: canvas.height, left: at(20, 100), right: at(canvas.width - 20, 100) };
    },
    [bytes.toString('base64'), type] as const,
  );

test('pictures: several become one PDF, in the order chosen', async ({ page }) => {
  await page.goto('/en/images/');
  await add(page, [
    { name: 'paper.jpg', mimeType: 'image/jpeg', buffer: readFileSync(fixture('paper.jpg')) },
    png('drawing.png', await drawing(page, 'image/png')),
  ]);
  await expect(page.getByRole('heading', { name: '2 pictures' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /^PDF/ })).toBeChecked();
  await page.getByRole('button', { name: 'Move picture 2 earlier' }).click();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { name, path } = await download(page);
  expect(name).toBe('images.pdf');
  expect(pdfinfo(path)).toMatch(/Pages:\s+2/);
  // The drawing is first, without loss and with its transparency.
  const images = execFileSync('pdfimages', ['-list', path], { encoding: 'utf8' });
  expect(images).toMatch(/1\s+0 image\s+300\s+200 .* image /);
  expect(images).toContain('smask');
  await page.getByRole('button', { name: 'Do something else with this file' }).click();
  await expect(page.getByText('images.pdf, 2 pages')).toBeVisible();
});

test('pictures: PNG to JPG, on a white background', async ({ page }) => {
  await page.goto('/en/images/');
  await add(page, png('drawing.png', await drawing(page, 'image/png')));
  await page.getByRole('radio', { name: /^JPG/ }).check();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { name, bytes } = await download(page);
  expect(name).toBe('drawing.jpg');
  const out = await inspect(page, bytes, 'image/jpeg');
  expect([out.width, out.height]).toEqual([300, 200]);
  expect(out.left[0]).toBeGreaterThan(195);
  expect(out.left[1]).toBeLessThan(15);
  for (const value of out.right) expect(value).toBeGreaterThan(250);
});

test('pictures: a phone photo is turned upright and loses its place', async ({ page }) => {
  await page.goto('/en/images/');
  const jpeg = await drawing(page, 'image/jpeg');
  // Exif with orientation 6 (a quarter turn), then a text standing for the place.
  const tiff = Buffer.from('4d4d002a00000008000101120003000000010006000000000000', 'hex');
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, Buffer.from('GPS-48.8566-2.3522')]);
  const head = Buffer.from([0xff, 0xe1, 0, body.length + 2]);
  const photo = Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
  await add(page, { name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.getByRole('radio', { name: /^JPG/ }).check();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { bytes } = await download(page);
  expect(bytes.includes('GPS-48')).toBe(false);
  expect(bytes.includes('Exif')).toBe(false);
  const out = await inspect(page, bytes, 'image/jpeg');
  expect([out.width, out.height]).toEqual([200, 300]);
});

test('PDF to pictures: every page, in an archive', async ({ page }) => {
  await openTool(page, '/en/to-images/', 'three-pages.pdf');
  await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { name, path } = await download(page);
  expect(name).toBe('three-pages-images.zip');
  expect(entries(path)).toEqual(['three-pages-page-1.jpg', 'three-pages-page-2.jpg', 'three-pages-page-3.jpg']);
  execFileSync('unzip', ['-tq', path]);
});

test('PDF to pictures: one page, detailed for printing', async ({ page }) => {
  await openTool(page, '/en/to-images/', 'three-pages.pdf');
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('checkbox', { name: 'Convert every page' }).uncheck();
  await page.getByRole('radio', { name: /^PNG/ }).check();
  await page.getByRole('radio', { name: /^Printing/ }).check();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { name, bytes } = await download(page);
  expect(name).toBe('three-pages-page-2.png');
  // An A4 page at 300 dots per inch.
  const { width, height } = await inspect(page, bytes, 'image/png');
  expect(Math.abs(width - 2480)).toBeLessThan(5);
  expect(Math.abs(height - 3508)).toBeLessThan(5);
});
