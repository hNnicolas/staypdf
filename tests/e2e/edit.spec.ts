import { download, expect, expectAccessible, expectFits, openTool, pdftotext, test } from './helpers';

const wait = { timeout: 30_000 };

test('correct a line with the keyboard: the old text is gone', async ({ page }) => {
  await openTool(page, '/en/edit/', 'libreoffice.pdf');
  const line = page.getByRole('button', { name: 'Amount due: 1250 EUR' });
  await expect(line).toBeVisible(wait);
  await expectAccessible(page);
  await line.focus();
  await page.keyboard.press('Enter');
  const input = page.getByRole('textbox', { name: 'New text of the line' });
  await expect(input).toBeFocused();
  await expectAccessible(page);
  await expectFits(page);
  await input.fill('Amount due: 1520 EUR');
  await page.keyboard.press('Enter');
  const corrected = page.getByRole('button', { name: 'Amount due: 1520 EUR (corrected)' });
  await expect(corrected).toBeFocused();
  await expect(page.getByText('1 line corrected')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('No correction yet')).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.getByRole('button', { name: 'See the original' }).click();
  await expect(page.getByText('This is the original page.')).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('The old text has been removed from the file.')).toBeVisible();
  await expectAccessible(page);
  const { name, bytes, path } = await download(page);
  expect(name).toBe('libreoffice-corrected.pdf');
  const text = pdftotext(path);
  expect(text).toContain('1520');
  expect(text).toContain('Paid by transfer.');
  expect(text).not.toContain('1250');
  expect(bytes.toString('latin1')).not.toContain('1250');
});

test('a click on the page opens the line under it, Escape leaves it as it was', async ({ page }) => {
  await openTool(page, '/en/edit/', 'secret.pdf');
  const line = page.locator('.text-line').nth(1);
  await expect(line).toBeAttached(wait);
  const box = await line.boundingBox();
  if (!box) throw new Error('no line');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const input = page.getByRole('textbox', { name: 'New text of the line' });
  await expect(input).toHaveValue(/^IBAN/);
  await input.fill('other');
  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
  await expect(page.getByText('No correction yet')).toBeVisible();
});

test('a character missing from the font is announced', async ({ page }) => {
  await openTool(page, '/en/edit/', 'chrome.pdf');
  await page.getByRole('button', { name: 'Total: 850 EUR' }).click(wait);
  await page.getByRole('textbox', { name: 'New text of the line' }).fill('Total: 920 EUR');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check before finishing');
  await expect(page.getByText(/in a similar font: 9 2/)).toBeVisible();
  await page.getByRole('button', { name: 'Change my corrections' }).click();
  await expect(page.getByRole('button', { name: 'Total: 920 EUR' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Continue anyway' }).click();
  expect(pdftotext((await download(page)).path)).not.toContain('850');
});

test('text drawn sideways can be corrected, and the page keeps its direction', async ({ page }) => {
  await openTool(page, '/en/edit/', 'sideways.pdf');
  await page.getByRole('button', { name: 'Sideways total: 480 EUR' }).click(wait);
  await page.getByRole('textbox', { name: 'New text of the line' }).fill('Sideways total: 840 EUR');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Finish' }).click();
  const { bytes } = await download(page);
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const first = (await PDFDocument.load(bytes)).getPage(0);
  expect(first.getRotation().angle).toBe(0);
  expect(first.getSize()).toEqual({ width: 595, height: 842 });
});

test('a scan has nothing to correct, and says so', async ({ page }) => {
  await openTool(page, '/en/edit/', 'scan.pdf');
  await expect(page.getByText('This PDF has no text to correct')).toBeVisible(wait);
});

test('the text engine is only downloaded by the tools that need it', async ({ page }) => {
  const wasm: string[] = [];
  page.context().on('request', (request) => {
    if (request.url().includes('staypdf_wasm')) wasm.push(request.url());
  });
  await openTool(page, '/en/crop/', 'secret.pdf');
  await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible();
  expect(wasm).toEqual([]);
});
