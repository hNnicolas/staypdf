import { expect, test } from '@playwright/test';
import { downloaded, expectAccessible, guardNetwork, openTool, pdftotext } from './helpers';

test('fix a word in its own font, with the keyboard, and the old word is gone', async ({ page }) => {
  const outside = guardNetwork(page);
  await openTool(page, '/edit/', 'libreoffice.pdf');
  const line = page.getByRole('button', { name: /Amount due: 1250 EUR/ });
  await expect(line).toBeVisible({ timeout: 30_000 });
  await expectAccessible(page);
  await line.focus();
  await page.keyboard.press('Enter');
  const input = page.getByRole('textbox', { name: /Correcting line/ });
  await expect(input).toBeFocused();
  await input.fill('Amount due: 1520 EUR');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Amount due: 1520 EUR/ })).toBeFocused();
  await expect(page.locator('.page-edit img')).toBeVisible();
  await expect(page.getByText('1 line changed')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('No changes yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.getByRole('button', { name: 'Save the PDF' }).click();
  await expect(page.getByText('The old text was removed from the file.')).toBeVisible();
  const { bytes, path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  const text = pdftotext(path);
  expect(text).toContain('1520');
  expect(text).not.toContain('1250');
  expect(bytes.toString('latin1')).not.toContain('1250');
  expect(outside).toEqual([]);
});

test('a missing character is announced before saving', async ({ page }) => {
  await openTool(page, '/edit/', 'chrome.pdf');
  const line = page.getByRole('button', { name: /850 EUR/ });
  await expect(line).toBeVisible({ timeout: 30_000 });
  await line.click();
  await page.getByRole('textbox', { name: /Correcting line/ }).fill('Total: 920 EUR');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Save the PDF' }).click();
  await expect(page.getByRole('heading', { name: 'Check before saving' })).toBeVisible();
  await expect(page.getByText(/not in the original font.*9 2/)).toBeVisible();
  await page.getByRole('button', { name: 'Save anyway' }).click();
  const { path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdftotext(path)).not.toContain('850');
});

test('a protected PDF opens with its password and the copy is unprotected', async ({ page }) => {
  await openTool(page, '/edit/', 'protected.pdf');
  await page.getByLabel('Password', { exact: true }).fill('test1234');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('The fixed copy has no password.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /Protected content/ })).toBeVisible();
});
