import { LOCALE_CODES } from '../../src/i18n/locales';
import { expect, expectAccessible, expectFits, test } from './helpers';

const PAGES = [
  '',
  'edit/',
  'fill/',
  'sign/',
  'organize/',
  'compress/',
  'convert/',
  'to-images/',
  'to-text/',
  'crop/',
  'to-pdf/',
  'scan/',
  'images/',
  'questions/',
  'privacy/',
  'legal/',
];

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page is accessible (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of PAGES) {
      await page.goto(`/fr/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);
    }
  });
}

test('every page fits every screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the screen size is set by hand here');
  for (const path of PAGES) {
    await page.goto(`/fr/${path}`);
    for (const width of [320, 360, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expectFits(page);
    }
  }
});

test('pages are complete before any script runs', async ({ request }) => {
  const html = await (await request.get('/fr/sign/')).text();
  expect(html).toContain('<html lang="fr">');
  expect(html).toContain('<title>Signer un PDF');
  expect(html).toContain('<link rel="canonical" href="https://staypdf.vercel.app/fr/sign/" />');
  expect(html).toContain('hreflang="en" href="https://staypdf.vercel.app/en/sign/"');
  expect(html).toContain('Content-Security-Policy');
  expect(html).toMatch(/<h1[^>]*>Signer un PDF<\/h1>/);
  expect(html).not.toMatch(/ style="/);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(PAGES.length * LOCALE_CODES.length);
});

test('structured data says what the page says', async ({ page }) => {
  await page.goto('/en/questions/');
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '');
  for (const { name, acceptedAnswer } of data.mainEntity) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByText(acceptedAnswer.text, { exact: true })).toBeVisible();
  }
});

test('the whole path to a tool works with the keyboard', async ({ page, browserName, isMobile }) => {
  test.skip(browserName === 'webkit' || isMobile, 'Safari and phones do not Tab to links by default');
  await page.goto('/en/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('input[type=file]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Or scan a paper' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/edit\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('the language changes without losing the page', async ({ page, isMobile }) => {
  await page.goto('/en/compress/');
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  await page.locator('summary', { hasText: 'English' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL(/\/fr\/compress\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alléger un PDF');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page).toHaveTitle(/^Compresser un PDF/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Make a PDF lighter');
});

for (const { code, title } of [
  { code: 'es', title: /^Corrija y firme/ },
  { code: 'pt', title: /^Corrija e assine/ },
  { code: 'de', title: /^PDFs korrigieren/ },
  { code: 'ru', title: /^Исправляйте/ },
  { code: 'zh', title: /^修改并签署/ },
  { code: 'ja', title: /^PDF をどこにも/ },
  { code: 'ko', title: /^PDF를 어디에도/ },
]) {
  test(`${code}: pages are translated and fit the screen`, async ({ page }) => {
    await page.goto(`/${code}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expectAccessible(page);
    for (const address of ['', 'sign/', 'images/', 'scan/', 'legal/']) {
      await page.goto(`/${code}/${address}`);
      await expectFits(page);
    }
  });
}

test('the colours chosen by hand are kept', async ({ page, isMobile }) => {
  await page.goto('/en/');
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('combobox', { name: 'Colours' }).selectOption('dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(20, 22, 42)');
  await page.reload();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(20, 22, 42)');
});

test('the project can be downloaded from GitHub', async ({ page }) => {
  await page.goto('/en/');
  const zip = 'https://github.com/hNnicolas/staypdf/archive/refs/heads/main.zip';
  await expect(page.getByRole('main').getByRole('link', { name: 'Download the project' })).toHaveAttribute('href', zip);
  await expect(page.getByRole('link', { name: 'View on GitHub' })).toBeVisible();
});

test('an unknown address says so', async ({ page }) => {
  await page.goto('/fr/nope/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cette page n’existe pas');
  await page.getByRole('link', { name: 'Aller à l’accueil' }).click();
  await expect(page).toHaveURL(/\/fr\/$/);
});
