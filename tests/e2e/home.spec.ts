import { expect, test } from '@playwright/test';
import { expectAccessible, guardNetwork } from './helpers';

test('home explains the promise and lists the tools', async ({ page }) => {
  const outside = guardNetwork(page);
  await page.goto('/');
  await expect(page).toHaveTitle(/StayPDF/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('without sending them anywhere');
  await expect(page.getByRole('link', { name: /Fix text/ })).toBeVisible();
  await expectAccessible(page);
  expect(outside).toEqual([]);
});

test('every page has its own title, description and alternates', async ({ request }) => {
  const res = await request.get('/fr/sign/');
  const html = await res.text();
  expect(html).toContain('<html lang="fr"');
  expect(html).toContain('<title>Signer un PDF');
  expect(html).toContain('hreflang="en" href="https://staypdf.vercel.app/sign/"');
  expect(html).toContain('Content-Security-Policy');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(16);
});

test('keyboard: skip link, then tools reachable in order', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari skips links on Tab unless the user turns it on');
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /Fix text/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/edit\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('language switch keeps the tool', async ({ page }) => {
  await page.goto('/compress/');
  await page.getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL(/\/fr\/compress\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compresser');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

for (const path of ['/', '/fr/', '/edit/', '/fr/sign/', '/fr/organize/', '/fr/protect/']) {
  test(`no horizontal scroll at 360 px: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
