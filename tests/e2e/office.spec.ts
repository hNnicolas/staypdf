import { letter, slides } from '../fixtures/office';
import { download, expect, expectAccessible, pdfinfo, pdftotext, test } from './helpers';

const send = (page: Parameters<typeof download>[0], name: string, buffer: Buffer) =>
  page.locator('input[type=file]').setInputFiles({ name, mimeType: '', buffer });

test('Word: a letter becomes a PDF, aligned to the left, and can be continued', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  await send(page, 'secret.docx', letter(['Dear neighbour,', 'Bien à vous, Zoé']));
  const { name, path } = await download(page);
  await expectAccessible(page);
  expect(name).toBe('secret.pdf');
  expect(pdfinfo(path)).toMatch(/Pages:\s+1\b[\s\S]*Page size:\s+595/);
  const text = pdftotext(path);
  expect(text).toMatch(/^ {0,3}Dear neighbour,/m);
  expect(text).toContain('Bien à vous, Zoé');
  await page.getByRole('button', { name: 'Do something else with this file' }).click();
  await expect(page.getByText('secret.pdf, 1 page')).toBeVisible();
});

test('PowerPoint: each slide becomes a page', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  await send(page, 'talk.pptx', slides(['First slide', 'Second slide']));
  const { path } = await download(page);
  expect(pdfinfo(path)).toMatch(/Pages:\s+2/);
  expect(pdftotext(path)).toMatch(/First slide[\s\S]*Second slide/);
});

test('CSV and text: every value is kept as written', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  await send(page, 'list.csv', Buffer.from('Code;Nom;Prix\n007;Élodie;1 234,50 €\n'));
  const text = pdftotext((await download(page)).path);
  for (const value of ['Code', '007', 'Élodie', '1 234,50 €']) expect(text).toContain(value);

  await page.goto('/en/to-pdf/');
  await send(page, 'note.txt', Buffer.from('Première ligne\n\n    decalée\nСпасибо'));
  const note = pdftotext((await download(page)).path);
  expect(note).toMatch(/Première ligne[\s\S]*decalée[\s\S]*Спасибо/);
});

test('Japanese: the font is loaded when needed', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  await send(page, 'letter.docx', letter(['こんにちは世界']));
  expect(pdftotext((await download(page)).path)).toContain('こんにちは世界');
});

test('Refused documents are explained, and another can be chosen', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  await send(page, 'old.doc', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  await expect(page.getByRole('alert')).toContainText('uses an older format');
  await expectAccessible(page);
  await send(page, 'broken.docx', letter(['Hello']).subarray(0, 300));
  await expect(page.getByRole('alert')).toContainText('could not be converted');
  await send(page, 'good.docx', letter(['Hello']));
  await expect(page.getByRole('button', { name: 'Download the PDF' })).toBeVisible({ timeout: 30_000 });
});
