import { download, expect, expectAccessible, openTool, pdfinfo, pdftotext, drawing, test } from './helpers';

const convert = async (page: Parameters<typeof download>[0], name: string, text: string) => {
  await page.goto('/en/to-pdf/');
  await page.locator('input[type=file]').setInputFiles({ name, mimeType: '', buffer: Buffer.from(text) });
  return download(page);
};

test('Markdown: headings, lists, tables and links', async ({ page }) => {
  const { name, path } = await convert(
    page,
    'notes.md',
    '---\ndraft: true\n---\n# Réunion\n\nUn **mot** et un [lien](https://example.org).\n\n3. trois\n4. quatre\n   - dedans\n\n- [x] fait\n\n| Nom | Prix |\n| --- | ---: |\n| Zoé | 12 € |\n\n```\na  b\n    c\n```\n',
  );
  expect(name).toBe('notes.pdf');
  const text = pdftotext(path);
  expect(text).not.toContain('draft');
  for (const part of [/Réunion/, /Un mot et un lien\./, /3\.\s+trois/, /4\.\s+quatre/, /•\s+dedans/, /\[x\] fait/]) {
    expect(text).toMatch(part);
  }
  expect(text).toMatch(/Nom\s+Prix[\s\S]*Zoé\s+12 €/);
  expect(text).toMatch(/a {2,}b\n {2,}c/);
});

test('HTML: nothing is run or fetched, and what is missing is said', async ({ page }) => {
  await page.goto('/en/to-pdf/');
  const inside = (await drawing(page, 'image/png')).toString('base64');
  const { path } = await convert(
    page,
    'page.html',
    `<!doctype html><title>Title</title><style>p{color:red}</style><h1>Hello &amp; welcome</h1>
     <p style="text-align:center">One
     two<script>document.title='run';fetch('https://example.org/a')</script></p>
     <img src="https://example.org/b.png" alt="A cat" onerror="fetch('https://example.org/c')">
     <img src="data:image/png;base64,${inside}" alt="Red">
     <table><tr><th rowspan="2">Tall</th><td>A<table><tr><td>Deep</td></tr></table></td></tr><tr><td>B</td></tr></table>`,
  );
  await expect(page.getByText('not stored in the file itself')).toBeVisible();
  await expect(page.getByText('not the design of the web page')).toBeVisible();
  await expectAccessible(page);
  const text = pdftotext(path);
  for (const part of ['Hello & welcome', 'One two', '[A cat]', 'Tall', 'Deep', 'B']) expect(text).toContain(part);
  expect(text).toMatch(/^ {10,}One two/m);
  expect(text).not.toMatch(/fetch|color/);
  expect(pdfinfo(path)).toMatch(/Pages:\s+1\b/);
});

test('PDF to text: read, copy and save', async ({ page }) => {
  await openTool(page, '/en/to-text/', 'three-pages.pdf');
  const area = page.getByRole('textbox', { name: 'Text of the PDF' });
  await expect(area).toBeVisible({ timeout: 30_000 });
  await expectAccessible(page);
  const shown = await area.inputValue();
  expect(shown.length).toBeGreaterThan(10);
  const { name, bytes } = await download(page);
  expect(name).toBe('three-pages.txt');
  expect(bytes.toString('utf8')).toBe(shown);
  await page.getByRole('button', { name: 'Copy the text' }).click();
});

test('PDF to text: a scan is explained', async ({ page }) => {
  await openTool(page, '/en/to-text/', 'scan.pdf');
  await expect(page.getByText('this PDF is probably a scan')).toBeVisible({ timeout: 30_000 });
  await expectAccessible(page);
});
