import { choose, download, expect, expectAccessible, openTool, test } from './helpers';

test('home asks what to do, then opens the tool with the same file', async ({ page }) => {
  await openTool(page, '/en/', 'three-pages.pdf');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you want to do?');
  await expect(page.getByText('three-pages.pdf, 3 pages')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: /^Crop the pages/ }).click();
  await expect(page.getByText('Page 1 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you want to do?');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('Choose a PDF')).toBeVisible();
});

test('a file can be dropped anywhere', async ({ page }) => {
  await page.goto('/en/');
  const data = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['hello'], 'notes.pdf', { type: 'application/pdf' }));
    return transfer;
  });
  await page.dispatchEvent('footer', 'dragover', { dataTransfer: data });
  await expect(page.getByText('Drop your PDF here')).toBeVisible();
  await page.dispatchEvent('footer', 'drop', { dataTransfer: data });
  await expect(page.getByRole('alert')).toContainText('not a PDF');
  await expect(page.getByText('Drop your PDF here')).toBeHidden();
});

test('damaged files are repaired when possible, or explained', async ({ page }) => {
  await openTool(page, '/en/crop/', 'broken.pdf');
  await expect(page.getByRole('alert')).toContainText('is damaged');
  await choose(page, 'damaged.pdf');
  await expect(page.getByText('damaged.pdf, 1 page')).toBeVisible();
});

test('a protected PDF asks for its password', async ({ page }) => {
  await openTool(page, '/en/compress/', 'protected.pdf');
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toBeFocused();
  await expectAccessible(page);
  await password.fill('wrong');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('does not open the file');
  await password.fill('test1234');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('protected.pdf, 1 page')).toBeVisible();
});

test('leaving unsaved work asks first', async ({ page }) => {
  await openTool(page, '/en/crop/', 'secret.pdf');
  await page.getByLabel('Top').fill('20');
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked++;
    void (asked === 1 ? dialog.dismiss() : dialog.accept());
  });
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Top')).toHaveValue('20');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What do you want to do?');
  expect(asked).toBe(2);
});

test('one result can go through another tool', async ({ page }) => {
  await openTool(page, '/en/crop/', 'secret.pdf');
  await page.getByLabel('Bottom').fill('100');
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await page.getByRole('button', { name: 'Do something else with this file' }).click();
  await expect(page.getByText('secret-cropped.pdf, 1 page')).toBeVisible();
  await page.getByRole('link', { name: /^Sign/ }).click();
  await page.getByRole('button', { name: 'Add today' }).click();
  await expect(page.getByRole('list', { name: 'Placed on the document' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  expect((await download(page)).name).toBe('secret-cropped-signed.pdf');
});

test('offline: a tool already used keeps working', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot cut the network of a service worker in WebKit');
  await page.goto('/en/crop/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await choose(page, 'three-pages.pdf');
  await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible();
  await context.setOffline(true);
  await page.goto('/en/crop/');
  await choose(page, 'three-pages.pdf');
  await page.getByLabel('Top').fill('10');
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  expect((await download(page)).name).toBe('three-pages-cropped.pdf');
});
