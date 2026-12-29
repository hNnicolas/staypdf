import { describe, expect, it } from 'vitest';
import { missingValues } from '../../src/config/site';
import { boxFromMargins, marginsFromBox, MIN_SIZE, NO_MARGINS } from '../../src/features/crop/margins';
import { lineAt, readingOrder, toEdits } from '../../src/features/edit/lines';
import { outputName } from '../../src/lib/files';
import type { EditLine, EditView } from '../../src/lib/pdf/engine-types';
import { looksLikePhoto, undoPngPredictor } from '../../src/lib/pdf/images';

const line = (id: number, text: string, x0: number, y0: number) =>
  ({ id, text, bbox: { x0, y0, x1: x0 + 100, y1: y0 + 12 } }) as EditLine;

describe('output names', () => {
  it('say what was done', () => {
    expect(outputName('contrat.pdf', 'signe')).toBe('contrat-signe.pdf');
    expect(outputName('Contrat.PDF', '', 'docx')).toBe('Contrat.docx');
    expect(outputName('.pdf', 'light')).toBe('document-light.pdf');
  });
});

describe('correcting lines', () => {
  const lines = [line(0, 'second', 50, 100), line(1, 'first', 50, 40), line(2, 'right', 300, 40)];
  const view = { pages: [{ lines }], fonts: [] } as unknown as EditView;

  it('only sends real changes', () => {
    expect(toEdits(view, { '0:0': 'second', '0:1': 'new' })).toEqual([{ page_index: 0, line_id: 1, text: 'new' }]);
  });

  it('lists lines as they are read', () => {
    expect(readingOrder(lines).map((l) => l.text)).toEqual(['first', 'right', 'second']);
  });

  it('accepts a tap next to a line, not far from it', () => {
    expect(lineAt(lines, 60, 45, 5)?.id).toBe(1);
    expect(lineAt(lines, 60, 60, 20)?.id).toBe(1);
    expect(lineAt(lines, 60, 60, 4)).toBeUndefined();
  });
});

describe('crop margins', () => {
  const page = { width: 500, height: 700 };

  it('round-trip with the drawn area', () => {
    const margins = { top: 10, right: 20, bottom: 30, left: 40 };
    expect(marginsFromBox(boxFromMargins(margins, page, 0), page)).toEqual(margins);
    expect(boxFromMargins(NO_MARGINS, page, 2)).toEqual({ page: 2, x: 0, y: 0, ...page });
  });

  it('never leave an empty page', () => {
    const box = boxFromMargins({ top: 900, right: 900, bottom: 0, left: 0 }, page, 0);
    expect(box.width).toBe(MIN_SIZE);
    expect(box.height).toBe(MIN_SIZE);
  });
});

describe('pictures', () => {
  it('tell photos from drawings', () => {
    const photo = new Uint8ClampedArray(40_000).map((_, i) => (i * 7919) % 251);
    expect(looksLikePhoto(photo)).toBe(true);
    expect(looksLikePhoto(new Uint8ClampedArray(40_000).fill(255))).toBe(false);
  });

  it('undo PNG row filters', () => {
    // Row 1 "sub", row 2 "up", one byte per pixel.
    expect([...undoPngPredictor(Uint8Array.from([1, 10, 5, 5, 2, 1, 1, 1]), 3, 1)]).toEqual([10, 15, 20, 11, 16, 21]);
  });
});

describe('site settings', () => {
  it('spot values that are still unknown', () => {
    expect(missingValues({ a: 'ok', b: { c: '[HOST_PHONE]' } })).toEqual(['site.b.c: [HOST_PHONE]']);
    expect(missingValues({ a: 'ok' })).toEqual([]);
  });
});
