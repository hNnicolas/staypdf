import type { Page } from '@playwright/test';
import { certificateFile, pdfsig } from '../certificates';
import { download, expect, expectAccessible, expectFits, openTool, pdftotext, test } from './helpers';

const giveCertificate = (page: Page, bytes: Uint8Array, name = 'zoe.p12') =>
  page
    .locator('input[type=file][accept^=".p12"]')
    .setInputFiles({ name, mimeType: 'application/x-pkcs12', buffer: Buffer.from(bytes) });

test('certificate: sign with a .p12 file, after a wrong password', async ({ page }) => {
  await openTool(page, '/en/sign/', 'three-pages.pdf');
  await page.getByRole('radio', { name: /^Yes, with my certificate/ }).check();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('alert')).toContainText('Choose your certificate and open it first.');

  await giveCertificate(page, new Uint8Array(100), 'holiday.p12');
  await page.getByRole('button', { name: 'Open the certificate' }).click();
  await expect(page.getByRole('alert')).toContainText('not a certificate that StayPDF can read');

  await giveCertificate(page, certificateFile({ password: 'Élève 12' }));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel('Password', { exact: true }).fill('eleve 12');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('This password does not open the file.');
  await expectAccessible(page);
  await page.getByLabel('Password', { exact: true }).fill('Élève 12');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Certificate of Zoé Lefèvre, issued by Test CA.')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  await expectAccessible(page);
  await expectFits(page);

  await page.getByRole('button', { name: "Add today's date" }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Digitally signed with the certificate of Zoé Lefèvre.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const { bytes, path } = await download(page);
  const report = pdfsig(bytes);
  expect(report).toContain('Signature is Valid');
  expect(report).toContain('Total document signed');
  expect(pdftotext(path)).toContain('Page number 3');
});

test('certificate: warns when the dates are over', async ({ page }) => {
  await page.clock.setFixedTime(new Date(Date.now() + 60 * 86_400_000));
  await openTool(page, '/en/sign/', 'three-pages.pdf');
  await page.getByRole('radio', { name: /^Yes, with my certificate/ }).check();
  await giveCertificate(page, certificateFile({ key: 'p256' }));
  await page.getByLabel('Password', { exact: true }).fill('secret');
  await page.getByRole('button', { name: 'Open the certificate' }).click();
  await expect(page.getByText(/^It expired on /)).toBeVisible();
});

test('certificate: one made here, then a second person signs the same file', async ({ page }) => {
  await openTool(page, '/en/sign/', 'form.pdf');
  const own = page.getByRole('radio', { name: /^Yes, with a certificate made here/ });
  await own.check();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('alert')).toContainText('Type your name first.');
  await page.getByLabel('Name to put on the certificate').fill('Jordan Sample');
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Digitally signed in the name of Jordan Sample.')).toBeVisible();
  const first = await download(page);
  expect(pdfsig(first.bytes)).toContain('Signature is Valid');

  await page.goto('/en/sign/');
  await page.locator('input[type=file]').first().setInputFiles(first.path);
  await expect(page.getByText('This PDF already has a digital signature.')).toBeVisible();
  await own.check();
  await expect(page.getByText(/^To keep the signature already in this PDF valid/)).toBeVisible();
  await page.getByLabel('Name to put on the certificate').fill('Alex Example');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Digitally signed in the name of Alex Example.')).toBeVisible();
  const second = pdfsig((await download(page)).bytes);
  expect(second.match(/Signature is Valid/g)).toHaveLength(2);
});
