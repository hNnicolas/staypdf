import { readFileSync } from 'node:fs';
import { add, download, expect, fixture, pdfinfo, test } from './helpers';

// The recorder reads pictures without a preview again, which the security policy refuses.
test.use({ trace: 'off' });

test('HEIC: an iPhone photo becomes an upright JPG', async ({ page }) => {
  await page.goto('/en/images/');
  await add(page, fixture('photo.heic'));
  await page.getByRole('radio', { name: /^JPG/ }).check();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  const { name, bytes } = await download(page);
  expect(name).toBe('photo.jpg');
  expect(bytes.includes('Exif')).toBe(false);
  const out = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    const at = (x: number, y: number) => [...(context?.getImageData(x, y, 1, 1).data ?? [])];
    return { width, height, top: at(400, 100), middle: at(400, 800) };
  }, bytes.toString('base64'));
  expect([out.width, out.height]).toEqual([800, 1200]);
  // The red band is on top, the blue disc in the middle.
  expect(out.top[0]).toBeGreaterThan(190);
  expect(out.top[2]).toBeLessThan(60);
  expect(out.middle[0]).toBeLessThan(60);
  expect(out.middle[2]).toBeGreaterThan(170);
});

test('HEIC: a damaged photo does not lose the others', async ({ page }) => {
  await page.goto('/en/images/');
  const photo = readFileSync(fixture('photo.heic'));
  await add(page, [
    { name: 'cut.heic', mimeType: '', buffer: photo.subarray(0, 2000) },
    { name: 'whole.HEIC', mimeType: '', buffer: photo },
  ]);
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  await expect(page.getByText('not included: cut.heic')).toBeVisible();
  const { name, path } = await download(page);
  expect(name).toBe('whole.pdf');
  expect(pdfinfo(path)).toMatch(/Pages:\s+1/);
});

test('HEIC: a photo of a paper can be scanned', async ({ page }) => {
  await page.goto('/en/scan/');
  await add(page, fixture('paper.heic'));
  const picture = page.getByAltText('The photo you took');
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1200);
  await expect(page.getByRole('radio', { name: /^Document/ })).toBeChecked();
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await page.getByRole('button', { name: 'Create the PDF' }).click();
  expect(pdfinfo((await download(page)).path)).toMatch(/Pages:\s+1/);
});
