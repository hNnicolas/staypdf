import { expect, test } from '@playwright/test';
import { downloaded, expectAccessible, fixture, pdftotext } from './helpers';

test('every tool works offline once prepared', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Network emulation for service workers is reliable in Chromium only');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const section = page.getByRole('region', { name: 'Use it without internet' });
  await expect(section.getByText(/About .* to download, only once\./)).toBeVisible();
  await expectAccessible(page);
  await section.getByRole('button', { name: 'Make every tool work offline' }).click();
  await expect(section.getByText('All tools are ready offline on this device.')).toBeVisible({ timeout: 60_000 });

  await context.setOffline(true);
  await page.goto('/ja/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PDFをどこにも送らずに編集');
  await page.goto('/edit/');
  await page.locator('input[type=file]').setInputFiles(fixture('libreoffice.pdf'));
  const line = page.getByRole('button', { name: /Amount due: 1250 EUR/ });
  await expect(line).toBeVisible({ timeout: 30_000 });
  await line.click();
  await page.getByRole('textbox', { name: /Correcting line/ }).fill('Amount due: 1520 EUR');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Save the PDF' }).click();
  const { path } = await downloaded(page, () => page.getByRole('button', { name: /Download/ }).click());
  expect(pdftotext(path)).toContain('1520');
});
