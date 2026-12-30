import {
  choose,
  download,
  expect,
  expectAccessible,
  expectFits,
  fixture,
  openTool,
  pdfinfo,
  pdftotext,
  test,
} from './helpers';

const wait = { timeout: 30_000 };

test('organize: join, move, turn and remove with the keyboard', async ({ page }) => {
  await openTool(page, '/en/organize/', 'three-pages.pdf');
  await expect(page.getByRole('heading', { name: '3 pages' })).toBeVisible(wait);
  await expect(page.getByRole('button', { name: 'Create the PDF' })).toBeDisabled();
  await expectAccessible(page);
  await expectFits(page);

  await choose(page, 'accents.pdf');
  await expect(page.getByRole('heading', { name: '4 pages' })).toBeVisible(wait);
  await expect(page.getByRole('img', { name: 'accents.pdf, page 1' })).toBeVisible(wait);

  const later = page.getByRole('button', { name: 'Move page 1 later' });
  await later.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Moved to position 2.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Move page 2 later' })).toBeFocused();

  await page.getByRole('button', { name: 'Turn page 1 to the right' }).click();
  await page.getByRole('button', { name: 'Remove page 3' }).click();
  await expect(page.getByRole('heading', { name: '3 pages' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Create the PDF' }).click();

  const { name, path } = await download(page);
  expect(name).toBe('three-pages-organized.pdf');
  expect(pdfinfo(path)).toMatch(/Pages:\s+3/);
  const original = pdftotext(fixture('three-pages.pdf')).split('\f');
  const pages = pdftotext(path).split('\f');
  expect(pages[1]).toBe(original[0]);
  expect(pdftotext(path)).not.toContain(original[2]?.trim());
});

test('organize: several checked pages at once, and undo', async ({ page }) => {
  await openTool(page, '/en/organize/', 'three-pages.pdf');
  await page.getByRole('checkbox', { name: 'Page 1' }).check(wait);
  await page.getByRole('checkbox', { name: 'Page 2' }).check();
  await page.getByLabel('Move to position').fill('2');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Page 3' })).toBeChecked();
  await page.getByRole('button', { name: 'Keep only these' }).click();
  await expect(page.getByRole('heading', { name: '2 pages' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: '3 pages' })).toBeVisible();
});

test('organize: a page can be dragged', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the buttons.');
  await openTool(page, '/en/organize/', 'three-pages.pdf');
  await expect(page.getByAltText('three-pages.pdf, page 3')).toBeVisible(wait);
  await page.locator('.thumbs li').nth(0).locator('.thumb').dragTo(page.locator('.thumbs li').nth(2).locator('.thumb'));
  await expect(page.locator('.thumbs li').nth(2).getByAltText('three-pages.pdf, page 1')).toBeVisible();
});

test('organize: a bad file does not stop the others', async ({ page }) => {
  await openTool(page, '/en/organize/', 'three-pages.pdf');
  await expect(page.getByRole('heading', { name: '3 pages' })).toBeVisible(wait);
  await page
    .locator('input[type=file]')
    .setInputFiles([fixture('paper.jpg'), fixture('protected.pdf'), fixture('accents.pdf')]);
  await expect(
    page.getByRole('heading', { name: 'This PDF has a password' }).or(page.getByLabel('Password', { exact: true })),
  ).toBeVisible(wait);
  await page.getByRole('button', { name: 'Choose another file' }).click();
  await expect(page.getByRole('heading', { name: '4 pages' })).toBeVisible(wait);
  await expect(page.getByRole('alert')).toContainText('paper.jpg');
});
