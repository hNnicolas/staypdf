import { execFileSync } from 'node:child_process';
import { choose, download, expect, expectAccessible, expectFits, fixture, pdfinfo, test } from './helpers';

test('scan: photos become a straight, clean PDF', async ({ page }) => {
  await page.goto('/en/scan/');
  await page.locator('input[type=file][multiple]').setInputFiles([fixture('paper.jpg'), fixture('paper.jpg')]);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Place the corners on the paper');
  const corner = page.getByRole('button', { name: 'Top left corner' });
  // The sheet is found: its corner is well inside the photo.
  const [before, picture] = [await corner.boundingBox(), await page.getByAltText('The photo you took').boundingBox()];
  expect((before?.x ?? 0) - (picture?.x ?? 0)).toBeGreaterThan((picture?.width ?? 0) * 0.15);
  await expect(page.getByRole('radio', { name: /^Document/ })).toBeChecked();
  await corner.focus();
  await page.keyboard.press('ArrowRight');
  expect((await corner.boundingBox())?.x).toBeGreaterThan(before?.x ?? 0);
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Keep this page' }).click();
  // The second photo comes next.
  await page.getByRole('radio', { name: /^Photo/ }).check();
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await expect(page.getByRole('heading', { name: '2 pages' })).toBeVisible();
  await page.getByRole('button', { name: 'Move page 2 earlier' }).click();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Create the PDF' }).click();
  await expect(page.getByText('their text cannot be selected')).toBeVisible();
  const { name, path } = await download(page);
  expect(name).toMatch(/^scan-\d{4}-\d\d-\d\d\.pdf$/);
  const info = pdfinfo(path);
  expect(info).toMatch(/Pages:\s+2/);
  // The photo was wide; the straightened sheet is tall.
  const size = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info);
  expect(Number(size?.[2])).toBeGreaterThan(Number(size?.[1]));
});

test('scan: an ordinary photo keeps its size and its colours', async ({ page }) => {
  await page.goto('/en/scan/');
  const scene = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 4000;
    const context = canvas.getContext('2d');
    if (!context) return '';
    for (let i = 0; i < 1200; i++) {
      context.fillStyle = `rgb(${(i * 53) % 200} ${(i * 91) % 180} ${(i * 37) % 160})`;
      context.fillRect((i % 30) * 100, Math.floor(i / 30) * 100, 100, 100);
    }
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1] ?? '';
  });
  await page
    .locator('input[type=file][multiple]')
    .setInputFiles({ name: 'room.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(scene, 'base64') });
  await expect(page.getByRole('radio', { name: /^Photo/ })).toBeChecked();
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await page.getByRole('button', { name: 'Create the PDF' }).click();
  const { path } = await download(page);
  expect(execFileSync('pdfimages', ['-list', path], { encoding: 'utf8' })).toMatch(/\b3000\s+4000\b/);
  // Row 5, column 10: the 161st square.
  const pixel = execFileSync('pdftoppm', ['-singlefile', '-scale-to-x', '300', '-scale-to-y', '400', path]);
  const at = pixel.length - 300 * 400 * 3 + (55 * 300 + 105) * 3;
  const square = [(160 * 53) % 200, (160 * 91) % 180, (160 * 37) % 160];
  square.forEach((value, i) => expect(Math.abs((pixel[at + i] ?? 0) - value)).toBeLessThan(12));
});

test('scan: a file that is not a picture is explained', async ({ page }) => {
  await page.goto('/en/scan/');
  await page
    .locator('input[type=file][multiple]')
    .setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('could not be read');
});

test('scan: phones open their own camera', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await page.goto('/en/scan/');
  await expect(page.locator('input[capture="environment"]')).toHaveAttribute('accept', 'image/*');
  await choose(page, 'paper.jpg');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Place the corners on the paper');
});

test('scan: take a photo with the webcam', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'needs a simulated camera');
  await page.goto('/en/scan/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  const shutter = page.getByRole('button', { name: 'Take the photo' });
  await expect(shutter).toBeFocused();
  await expectAccessible(page);
  await shutter.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Place the corners on the paper');
  await page.getByRole('button', { name: 'Keep this page' }).click();
  await page.getByRole('button', { name: 'Create the PDF' }).click();
  const { path } = await download(page);
  expect(pdfinfo(path)).toMatch(/Pages:\s+1/);
});

test('scan: without a camera, photos are proposed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use their own camera');
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotFoundError'));
  });
  await page.goto('/en/scan/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await expect(page.getByRole('alert')).toContainText('No camera was found');
});

test('scan: an address without https explains why the camera is blocked', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use their own camera');
  await page.addInitScript(() => {
    delete (Navigator.prototype as { mediaDevices?: MediaDevices }).mediaDevices;
  });
  await page.goto('/en/scan/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await expect(page.getByRole('alert')).toContainText('not secure');
  await page.getByRole('button', { name: 'Close the camera' }).click();
  await expect(page.getByText('Choose photos', { exact: true })).toBeVisible();
});
