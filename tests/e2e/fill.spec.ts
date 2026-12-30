import { download, expect, expectAccessible, expectFits, openTool, pdftotext, test } from './helpers';

const wait = { timeout: 30_000 };

test('form: fill in every kind of field, then go on to sign', async ({ page }) => {
  await openTool(page, '/en/fill/', 'membership.pdf');
  const name = page.getByRole('textbox', { name: '1. Your full name (required)' });
  await expect(name).toBeVisible(wait);
  await expect(page.getByRole('button', { name: 'Create the filled PDF' })).toBeDisabled();
  await expectAccessible(page);
  await expectFits(page);

  await name.fill('Zoé 山田');
  await page.getByRole('checkbox', { name: '3. newsletter' }).check();
  await page.getByRole('radio', { name: 'reduced' }).check();
  await page.getByLabel('5. country').selectOption('Japan');
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByLabel('6. comments').fill('Bonjour');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Create the filled PDF' }).click();

  const { name: file, path } = await download(page);
  expect(file).toBe('membership-filled.pdf');
  const text = pdftotext(path);
  for (const part of ['Zoé 山田', 'Lyon', 'Japan', 'Bonjour']) expect(text).toContain(part);
  await page.getByRole('button', { name: 'Do something else with this file' }).click();
  await expect(page.getByText('membership-filled.pdf, 2 pages')).toBeVisible();
});

test('form: a click on the page goes to the field', async ({ page }) => {
  await openTool(page, '/en/fill/', 'membership.pdf');
  await expect(page.locator('.field-box')).toHaveCount(6, wait);
  await page.locator('.field-box').nth(1).click();
  await expect(page.getByLabel('2. home city')).toBeFocused();
  await page.locator('.field-box').nth(2).click();
  await expect(page.getByRole('checkbox', { name: '3. newsletter' })).toBeChecked();
});

test('form: a PDF without fields leads to Sign', async ({ page }) => {
  await openTool(page, '/en/fill/', 'three-pages.pdf');
  await expect(page.getByText('This PDF has no field to fill in.')).toBeVisible(wait);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Open Sign' }).click();
  await expect(page).toHaveURL(/\/en\/sign\/$/);
});
