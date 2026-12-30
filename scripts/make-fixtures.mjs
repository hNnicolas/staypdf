// Builds the synthetic test PDFs in tests/fixtures. No real personal document is used.
import { chromium } from '@playwright/test';
import { PDFDocument, PDFName, PDFString, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib';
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
const accents = `<style>@font-face{font-family:Sans;src:url(${font('schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2')})}
  body{font-family:Sans;font-size:16px;margin:60px}</style>
  <p>Reçu le 3 février à Besançon</p><p>Élève : Zoé Lefèvre, œuvre complète</p><p>Coût de l’être : 12 €</p>`;
await page.setContent(accents);
await page.evaluate(() => document.fonts.ready);
writeFileSync(join(out, 'accents.pdf'), await page.pdf({ format: 'A4' }));

// A sheet photographed at an angle on a dark table, with a shadow.
await page.setViewportSize({ width: 1200, height: 900 });
await page.setContent(`<style>
  @font-face{font-family:Sans;src:url(${font('schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2')})}
  body{margin:0;background:#3b3029;perspective:1600px;height:900px;overflow:hidden}
  div{position:absolute;left:330px;top:60px;width:540px;height:764px;padding:50px;box-sizing:border-box;
    background:linear-gradient(120deg,#f1ece0,#b9b2a4);font:26px Sans;color:#222;
    transform:rotateX(18deg) rotateY(-12deg) rotateZ(5deg)}</style>
  <div><p>Receipt 118</p><p>Received from Jordan Sample</p><p>Thank you.</p></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(out, 'paper.jpg'), type: 'jpeg', quality: 85 });
const paper = readFileSync(join(out, 'paper.jpg'));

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

{
  // A scan: one picture per page, no text.
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(paper);
  doc.addPage([842, 632]).drawImage(image, { x: 0, y: 0, width: 842, height: 632 });
  writeFileSync(join(out, 'scan.pdf'), await doc.save());
}
{
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 120; i++)
    doc.addPage([595, 842]).drawText(`Long document, page ${i}`, { x: 72, y: 760, size: 14, font: helvetica });
  writeFileSync(join(out, 'long.pdf'), await doc.save());
}
{
  const doc = await textDoc(['Registration form'], null);
  const field = doc.getForm().createTextField('full.name');
  field.setText('Jordan Sample');
  field.addToPage(doc.getPage(0), { x: 72, y: 680, width: 240, height: 26 });
  writeFileSync(join(out, 'form.pdf'), await doc.save());
}
{
  // Every kind of field, on two pages, one of them with words for people and one locked.
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const [first, second] = [doc.addPage([595, 842]), doc.addPage([595, 842])];
  const write = (page, text, y) => page.drawText(text, { x: 60, y, size: 12, font });
  ['Membership', 'Full name', 'City', 'Newsletter', 'Standard / reduced', 'Country'].forEach((text, i) =>
    write(first, text, 780 - i * 40),
  );
  write(second, 'Comments', 780);
  const form = doc.getForm();
  const name = form.createTextField('person.full_name');
  name.acroField.dict.set(PDFName.of('TU'), PDFString.of('Your full name'));
  name.enableRequired();
  name.addToPage(first, { x: 220, y: 732, width: 250, height: 22 });
  const city = form.createTextField('person.home_city');
  city.setText('Lyon');
  city.setMaxLength(20);
  city.addToPage(first, { x: 220, y: 692, width: 250, height: 22 });
  form.createCheckBox('newsletter').addToPage(first, { x: 220, y: 656, width: 16, height: 16 });
  const card = form.createRadioGroup('card');
  card.addOptionToPage('standard', first, { x: 220, y: 616, width: 16, height: 16 });
  card.addOptionToPage('reduced', first, { x: 260, y: 616, width: 16, height: 16 });
  const country = form.createDropdown('country');
  country.addOptions(['France', 'Belgium', 'Japan']);
  country.select('France');
  country.addToPage(first, { x: 220, y: 572, width: 250, height: 22 });
  const comments = form.createTextField('comments');
  comments.enableMultiline();
  comments.addToPage(second, { x: 60, y: 600, width: 470, height: 160 });
  const reference = form.createTextField('reference');
  reference.setText('REF-1');
  reference.enableReadOnly();
  reference.addToPage(second, { x: 400, y: 790, width: 130, height: 20 });
  writeFileSync(join(out, 'membership.pdf'), await doc.save());
}
{
  // Text drawn sideways on an upright page, as some software exports landscape tables.
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  doc
    .addPage([595, 842])
    .drawText('Sideways total: 480 EUR', { x: 300, y: 200, size: 18, font: helvetica, rotate: degrees(90) });
  writeFileSync(join(out, 'sideways.pdf'), await doc.save());
}
{
  // Japanese with a font that is named but not embedded: readers need the character maps we ship.
  const doc = await PDFDocument.create();
  const { context } = doc;
  const info = { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Japan1'), Supplement: 2 };
  const descriptor = context.register(
    context.obj({
      Type: 'FontDescriptor',
      FontName: 'HeiseiKakuGo-W5',
      Flags: 4,
      FontBBox: [-92, -250, 1010, 922],
      ItalicAngle: 0,
      Ascent: 752,
      Descent: -221,
      CapHeight: 737,
      StemV: 114,
    }),
  );
  const cid = context.register(
    context.obj({
      Type: 'Font',
      Subtype: 'CIDFontType0',
      BaseFont: 'HeiseiKakuGo-W5',
      CIDSystemInfo: info,
      FontDescriptor: descriptor,
      DW: 1000,
    }),
  );
  const type0 = context.register(
    context.obj({
      Type: 'Font',
      Subtype: 'Type0',
      BaseFont: 'HeiseiKakuGo-W5-UniJIS-UCS2-H',
      Encoding: 'UniJIS-UCS2-H',
      DescendantFonts: [cid],
    }),
  );
  const p = doc.addPage([595, 842]);
  p.node.setFontDictionary(PDFName.of('F1'), type0);
  const hex = [...'領収書 東京都'].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  const stream = context.register(context.flateStream(`BT /F1 24 Tf 72 700 Td <${hex}> Tj ET`));
  p.node.set(PDFName.of('Contents'), stream);
  writeFileSync(join(out, 'japanese.pdf'), await doc.save());
}
{
  // Damaged: the index at the end of the file is missing, then almost everything is.
  const doc = await textDoc(['Recovered content'], null);
  const bytes = await doc.save({ useObjectStreams: false });
  const index = Buffer.from(bytes).lastIndexOf('xref\n0');
  writeFileSync(join(out, 'damaged.pdf'), bytes.subarray(0, index));
  writeFileSync(join(out, 'broken.pdf'), bytes.subarray(0, 60));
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
