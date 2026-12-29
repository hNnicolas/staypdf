// Builds the synthetic test PDFs in tests/fixtures. No real personal document is used.
import { chromium } from '@playwright/test';
import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = new URL('../tests/fixtures/', import.meta.url).pathname;
const font = (file) =>
  `data:font/woff2;base64,${readFileSync(new URL(`../node_modules/@fontsource/${file}`, import.meta.url)).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();

// Chrome: embedded subset fonts (Identity-H), handwriting font like a filled-in form.
await page.setContent(`<style>
  @font-face{font-family:Hand;src:url(${font('caveat/files/caveat-latin-400-normal.woff2')})}
  @font-face{font-family:Sans;src:url(${font('schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2')})}
  body{font-family:Sans;font-size:16px;margin:60px} .hand{font-family:Hand;font-size:28px;color:#1f2a7a}
</style>
<h1>Quote 2041</h1>
<p>Client: Jordan Sample</p>
<p class="hand">Total: 850 EUR</p>
<p>Thank you for your trust.</p>`);
await page.evaluate(() => document.fonts.ready);
writeFileSync(join(out, 'chrome.pdf'), await page.pdf({ format: 'A4' }));

// Photos: a page with a large JPEG, to compress.
const jpeg = await page.evaluate(async () => {
  const c = document.createElement('canvas');
  c.width = 3000;
  c.height = 2000;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `hsl(${(i * 37) % 360} 70% ${30 + (i % 40)}%)`;
    ctx.fillRect(Math.random() * 3000, Math.random() * 2000, 40 + Math.random() * 200, 40 + Math.random() * 200);
  }
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
});
await browser.close();

{
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(new Uint8Array(jpeg));
  for (let i = 0; i < 2; i++) {
    const p = doc.addPage([595, 842]);
    p.drawImage(image, { x: 40, y: 300, width: 515, height: 343 });
    p.drawText(`Holiday photo ${i + 1}`, {
      x: 40,
      y: 260,
      size: 18,
      font: await doc.embedFont(StandardFonts.Helvetica),
    });
  }
  writeFileSync(join(out, 'photos.pdf'), await doc.save());
}

// Text pages with standard Helvetica: rotated, cropped, protected, secret.
async function textDoc(lines, setup) {
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage([595, 842]);
  lines.forEach((line, i) =>
    p.drawText(line, { x: 72, y: 760 - i * 28, size: 16, font: helvetica, color: rgb(0, 0, 0) }),
  );
  setup?.(p, doc);
  return doc;
}
writeFileSync(
  join(out, 'secret.pdf'),
  await (
    await textDoc(['Account holder: Jordan Sample', 'IBAN FR76 3000 6000 0112 3456 7890 189', 'Keep this page.'])
  ).save(),
);
writeFileSync(
  join(out, 'rotated.pdf'),
  await (await textDoc(['This page is rotated 90 degrees.'], (p) => p.setRotation(degrees(90)))).save(),
);
writeFileSync(
  join(out, 'cropped.pdf'),
  await (await textDoc(['Cropped page', 'Second line'], (p) => p.setCropBox(50, 400, 400, 420))).save(),
);
{
  const doc = await textDoc(['Protected content'], null);
  doc.encrypt({ userPassword: 'test1234', ownerPassword: 'test1234', algorithm: 'AES-256' });
  writeFileSync(join(out, 'protected.pdf'), await doc.save());
}
{
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++)
    doc.addPage([595, 842]).drawText(`Page number ${i}`, { x: 72, y: 760, size: 24, font: helvetica });
  writeFileSync(join(out, 'three-pages.pdf'), await doc.save());
}

// LibreOffice: writes `Tf[<..>]TJ` with no space between operators.
const soffice = ['/opt/homebrew/bin/soffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice'].find(existsSync);
if (soffice) {
  const dir = mkdtempSync(join(tmpdir(), 'staypdf-'));
  writeFileSync(
    join(dir, 'libreoffice.html'),
    '<html><body><p>Invoice for Mrs Durand</p><p>Amount due: 1250 EUR</p><p>Paid by transfer.</p></body></html>',
  );
  execFileSync(
    soffice,
    ['--headless', '--convert-to', 'pdf:writer_pdf_Export', '--outdir', dir, join(dir, 'libreoffice.html')],
    { stdio: 'ignore' },
  );
  writeFileSync(join(out, 'libreoffice.pdf'), readFileSync(join(dir, 'libreoffice.pdf')));
} else {
  console.warn('LibreOffice not found: tests/fixtures/libreoffice.pdf kept as is');
}
console.log('fixtures written to', out);
