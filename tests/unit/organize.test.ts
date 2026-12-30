import { PDFDocument, PDFName, PDFString, StandardFonts } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { moveTo, turnRight, type PageItem } from '../../src/features/organize/pages';
import { load } from '../../src/lib/pdf/document';
import { organize } from '../../src/lib/pdf/organize';
import { containsText, fixture, pdfinfo, pdftotext } from './helpers';

const pick = (source: number, page: number, turn = 0) => ({ source, page, turn });

/** Three pages that all lead to each other: a link, a bookmark and a field on the second one. */
async function linked(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = ['Alpha', 'Secret', 'Omega'].map((text) => {
    const page = doc.addPage([400, 500]);
    page.drawText(`${text} words`, { x: 50, y: 400, font });
    return page;
  });
  const [first, second] = pages;
  if (!first || !second) throw new Error('no page');
  const link = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 9, 9], Dest: [second.ref, 'Fit'] });
  first.node.addAnnot(doc.context.register(link));
  const field = doc.getForm().createTextField('hidden.answer');
  field.setText('Secret answer');
  field.addToPage(second, { x: 50, y: 300, width: 100, height: 20 });
  const other = doc.getForm().createTextField('kept.answer');
  other.setText('Kept answer');
  other.addToPage(first, { x: 50, y: 300, width: 100, height: 20 });
  const outline = doc.context.obj({ Title: PDFString.of('Secret chapter'), Dest: [second.ref, 'Fit'] });
  const entry = doc.context.register(outline);
  doc.catalog.set(
    PDFName.of('Outlines'),
    doc.context.register(doc.context.obj({ First: entry, Last: entry, Count: 1 })),
  );
  return doc.save();
}

describe('organize', () => {
  it('orders, turns and joins pages of several files', async () => {
    const out = await organize(
      [fixture('three-pages.pdf'), fixture('accents.pdf')],
      [pick(0, 2), pick(1, 0, 90), pick(0, 0, 180)],
    );
    expect(pdfinfo(out)).toMatch(/Pages:\s+3/);
    const doc = await load(out);
    expect(doc.getPages().map((page) => page.getRotation().angle)).toEqual([0, 90, 180]);
    const pages = pdftotext(out).split('\f');
    const original = pdftotext(fixture('three-pages.pdf')).split('\f');
    expect(pages[0]).toBe(original[2]);
    expect(pages[2]?.trim()).not.toBe('');
  });

  it('leaves nothing of a removed page in the file', async () => {
    const source = await linked();
    expect(containsText(source, 'Secret words')).toBe(true);
    const out = await organize([source], [pick(0, 2), pick(0, 0)]);
    expect(pdftotext(out)).toMatch(/Omega words[\s\S]*Alpha words[\s\S]*Kept answer/);
    for (const text of ['Secret words', 'Secret answer', 'Secret chapter', 'hidden.answer']) {
      expect(containsText(out, text), text).toBe(false);
    }
    const form = (await load(out)).getForm();
    expect(form.getFields().map((field) => field.getName())).toEqual(['kept.answer']);
  });

  it('takes nothing more than the chosen pages from an added file', async () => {
    const out = await organize([fixture('three-pages.pdf'), await linked()], [pick(0, 0), pick(1, 0)]);
    expect(pdfinfo(out)).toMatch(/Pages:\s+2/);
    expect(pdftotext(out)).toContain('Kept answer');
    for (const text of ['Secret words', 'Secret answer']) expect(containsText(out, text), text).toBe(false);
  });

  it('keeps settings written on the parent of the pages', async () => {
    const doc = await load(await linked());
    const root = doc.catalog.Pages();
    for (const page of doc.getPages()) page.node.delete(PDFName.of('MediaBox'));
    root.set(PDFName.of('MediaBox'), doc.context.obj([0, 0, 300, 700]));
    const out = await organize([await doc.save()], [pick(0, 1), pick(0, 0), pick(0, 2)]);
    expect(pdfinfo(out)).toMatch(/Page size:\s+300 x 700/);
  });
});

describe('list of pages', () => {
  const items: PageItem[] = [1, 2, 3, 4].map((key) => ({ key, source: 0, page: key - 1, turn: 0 }));
  const keys = (list: PageItem[]) => list.map(({ key }) => key).join('');

  it('moves one or several pages', () => {
    expect(keys(moveTo(items, new Set([1]), 2))).toBe('2134');
    expect(keys(moveTo(items, new Set([4]), 3))).toBe('1243');
    expect(keys(moveTo(items, new Set([1, 3]), 99))).toBe('2413');
    expect(keys(moveTo(items, new Set([2, 4]), -5))).toBe('2413');
  });

  it('comes back upright after four turns', () => {
    let list = items;
    for (let i = 0; i < 4; i++) list = turnRight(list, new Set([2]));
    expect(list).toEqual(items);
  });
});
