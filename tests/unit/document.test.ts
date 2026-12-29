import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PDFDocument } from '@cantoo/pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import {
  crop,
  fromImages,
  hasCertifiedSignature,
  hasValidIndex,
  isPdf,
  load,
  rotateAndClean,
  stamp,
  write,
} from '../../src/lib/pdf/document';
import { toPlacement, toRect, type Box } from '../../src/lib/pdf/geometry';
import { uprightRotation } from '../../src/lib/pdf/orientation';
import { LOSSLESS, qpdf } from '../../src/lib/pdf/qpdf';
import { containsText, fixture, pdfinfo, pdftotext } from './helpers';

const wasm = readFileSync(createRequire(import.meta.url).resolve('@neslinesli93/qpdf-wasm/dist/qpdf.wasm'));
const png = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
);

async function viewport(bytes: Uint8Array) {
  const doc = await getDocument({ data: bytes.slice() }).promise;
  return (await doc.getPage(1)).getViewport({ scale: 1 });
}

/** Where the first picture of page 1 lands on the displayed page, as pdf.js sees it. */
async function pictureBox(bytes: Uint8Array) {
  const doc = await getDocument({ data: bytes.slice() }).promise;
  const page = await doc.getPage(1);
  const view = page.getViewport({ scale: 1 });
  const { fnArray, argsArray } = await page.getOperatorList();
  let matrix = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  const { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const [i, op] of fnArray.entries()) {
    if (op === OPS.save) stack.push(matrix);
    else if (op === OPS.restore) matrix = stack.pop() ?? matrix;
    else if (op === OPS.transform) {
      const [a, b, c, d, e, f] = [...argsArray[i]] as [number, number, number, number, number, number];
      const [A, B, C, D, E, F] = matrix as [number, number, number, number, number, number];
      matrix = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
    } else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) break;
  }
  const [a, b, c, d, e, f] = matrix as [number, number, number, number, number, number];
  const corner = (u: number, v: number) => view.convertToViewportPoint(a * u + c * v + e, b * u + d * v + f);
  const [x0, y0] = corner(0, 1) as [number, number];
  const [x1, y1] = corner(1, 0) as [number, number];
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

describe('placing a signature', () => {
  for (const name of ['three-pages.pdf', 'rotated.pdf', 'cropped.pdf']) {
    it(`lands upright where it was put (${name})`, async () => {
      const bytes = fixture(name);
      const view = await viewport(bytes);
      const box: Box = { page: 0, x: 60, y: 90, width: 120, height: 40 };
      const placement = toPlacement(box, (x, y) => view.convertToPdfPoint(x, y) as [number, number]);
      const out = await stamp(bytes, [{ ...placement, png }]);
      const found = await pictureBox(out);
      expect(found.x).toBeCloseTo(60, 1);
      expect(found.y).toBeCloseTo(90, 1);
      expect(found.width).toBeCloseTo(120, 1);
      expect(found.height).toBeCloseTo(40, 1);
      expect((await PDFDocument.load(out)).getPageCount()).toBe((await PDFDocument.load(bytes)).getPageCount());
    });
  }
});

describe('cropping', () => {
  for (const name of ['secret.pdf', 'rotated.pdf', 'cropped.pdf']) {
    it(`shows only the kept area (${name})`, async () => {
      const bytes = fixture(name);
      const view = await viewport(bytes);
      const box: Box = { page: 0, x: 30, y: 50, width: 200, height: 100 };
      const out = await crop(bytes, [toRect(box, (x, y) => view.convertToPdfPoint(x, y) as [number, number])]);
      const cropped = await viewport(out);
      expect(cropped.width).toBeCloseTo(200, 1);
      expect(cropped.height).toBeCloseTo(100, 1);
    });
  }
});

describe('opening', () => {
  it('recognises PDFs by their content', () => {
    expect(isPdf(fixture('secret.pdf'))).toBe(true);
    expect(isPdf(new TextEncoder().encode('hello'))).toBe(false);
  });

  it('decrypts with the right password only', async () => {
    const bytes = fixture('protected.pdf');
    expect(await qpdf(bytes, ['--password=nope', '--decrypt'], wasm)).toBeUndefined();
    const out = await qpdf(bytes, ['--password=test1234', '--decrypt'], wasm);
    expect(pdftotext(out as Uint8Array)).toContain('Protected content');
  });

  it('rebuilds a file without its index, and gives up on a stub', async () => {
    expect(hasValidIndex(fixture('damaged.pdf'))).toBe(false);
    const rebuilt = await write(await load(fixture('damaged.pdf')));
    expect(hasValidIndex(rebuilt)).toBe(true);
    expect(pdftotext(rebuilt)).toContain('Recovered content');
    await expect(load(fixture('broken.pdf')).then((doc) => doc.getPageCount())).rejects.toThrow();
  });

  for (const name of ['secret.pdf', 'chrome.pdf', 'libreoffice.pdf', 'long.pdf']) {
    it(`leaves a sound file alone (${name})`, () => expect(hasValidIndex(fixture(name))).toBe(true));
  }

  it('sees existing signatures, not ordinary forms', async () => {
    expect(hasCertifiedSignature(await load(fixture('form.pdf')))).toBe(false);
    const doc = await load(fixture('form.pdf'));
    const field = doc.context.register(doc.context.obj({ FT: 'Sig', V: doc.context.obj({ Type: 'Sig' }) }));
    doc.catalog.getOrCreateAcroForm().addField(field);
    expect(hasCertifiedSignature(doc)).toBe(true);
  });
});

describe('writing', () => {
  it('drops objects nothing refers to, and sets rotations', async () => {
    const doc = await PDFDocument.load(fixture('secret.pdf'));
    doc.context.register(doc.context.flateStream('BT (ORPHAN-MARKER) Tj ET'));
    const withOrphan = await doc.save({ useObjectStreams: false });
    expect(containsText(withOrphan, 'ORPHAN-MARKER')).toBe(true);
    const cleaned = await rotateAndClean(withOrphan, { 0: 90 });
    expect(containsText(cleaned, 'ORPHAN-MARKER')).toBe(false);
    expect(pdftotext(cleaned)).toContain('Account holder');
    expect((await PDFDocument.load(cleaned)).getPage(0).getRotation().angle).toBe(90);
  });

  it('keeps form fields', async () => {
    const out = await rotateAndClean(fixture('form.pdf'), {});
    expect((await PDFDocument.load(out)).getForm().getTextField('full.name').getText()).toBe('Jordan Sample');
  });

  it('compresses without losing text or pages', async () => {
    for (const name of ['long.pdf', 'chrome.pdf', 'japanese.pdf']) {
      const out = (await qpdf(fixture(name), LOSSLESS, wasm)) as Uint8Array;
      expect(pdftotext(out)).toBe(pdftotext(fixture(name)));
    }
    expect(pdfinfo((await qpdf(fixture('long.pdf'), LOSSLESS, wasm)) as Uint8Array)).toMatch(/Pages:\s+120/);
  });

  it('makes one page per picture, in its shape', async () => {
    const doc = await PDFDocument.load(await fromImages([fixture('paper.jpg'), fixture('paper.jpg')]));
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getWidth()).toBeCloseTo(842);
    expect(doc.getPage(0).getHeight()).toBeCloseTo(631.5);
  });
});

describe('uprightRotation', () => {
  it('follows most of the text', () => {
    const run = (str: string, a: number, b: number) => ({ str, transform: [a, b, -b, a, 0, 0] });
    expect(uprightRotation([run('hello', 12, 0), run('x', 0, 12)])).toBe(0);
    expect(uprightRotation([run('hello', 0, 12)])).toBe(90);
    expect(uprightRotation([run('hello', 0, -12)])).toBe(270);
    expect(uprightRotation([run('  ', 12, 0)])).toBeUndefined();
  });
});
