import { add, download, drawing, entries, expect, expectAccessible, png, test } from './helpers';

// The recorder reads broken pictures again, which the security policy refuses.
test.use({ trace: 'off' });

test('pictures: a bad file does not lose the others', async ({ page }) => {
  await page.goto('/en/images/');
  const good = await drawing(page, 'image/png');
  await add(page, [png('a.png', good), png('broken.png', Buffer.from('hello')), png('a.png', good)]);
  await page.getByRole('radio', { name: /^PNG/ }).check();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  await expect(page.getByText('not included: broken.png')).toBeVisible();
  await expectAccessible(page);
  const { name, path } = await download(page);
  expect(name).toBe('images.zip');
  expect(entries(path)).toEqual(['a.png', 'a-2.png']);
});

test('pictures: nothing readable is explained', async ({ page }) => {
  await page.goto('/en/images/');
  await add(page, png('photo.png', Buffer.from('hello')));
  await expect(page.getByText('photo.png', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No picture could be read');
  await page.getByRole('button', { name: 'Remove picture 1' }).click();
  await expect(page.getByText('Choose pictures')).toBeVisible();
});
