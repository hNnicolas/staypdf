import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import init, { open, save } from '../../src/engine/pkg/staypdf_wasm.js';
import type { EditView, LineEdit, SaveReport } from '../../src/engine/types';
import { rewriteWithoutOrphans } from '../../src/lib/clean';
import { containsText, fixture, pdftotext } from './helpers';

beforeAll(async () => {
  await init({ module_or_path: readFileSync(new URL('../../src/engine/pkg/staypdf_wasm_bg.wasm', import.meta.url)) });
});

function openView(name: string): EditView {
  const view = JSON.parse(open(fixture(name))) as EditView & { ok: boolean };
  expect(view.ok).toBe(true);
  return view;
}

function edit(view: EditView, from: string, to: string): LineEdit {
  for (const [page_index, page] of view.pages.entries()) {
    const line = page.lines.find((l) => l.text.includes(from));
    if (line) return { page_index, line_id: line.id, text: line.text.replace(from, to) };
  }
  throw new Error(`no line with ${from}`);
}

async function saved(edits: LineEdit[]): Promise<{ report: SaveReport; pdf: Uint8Array }> {
  const out = save(JSON.stringify(edits));
  const length = new DataView(out.buffer, out.byteOffset, 4).getUint32(0, true);
  const report = JSON.parse(new TextDecoder().decode(out.subarray(4, 4 + length))) as SaveReport;
  return { report, pdf: await rewriteWithoutOrphans(out.slice(4 + length)) };
}

describe('text correction engine', () => {
  it('changes a word in an embedded handwriting font and removes the old one (Chrome)', async () => {
    const view = openView('chrome.pdf');
    // The subset only embeds the digits it used: 5, 8 and 0 are there.
    const { report, pdf } = await saved([edit(view, '850', '580')]);
    expect(report.lines).toEqual([]);
    const text = pdftotext(pdf);
    expect(text).toContain('580');
    expect(text).not.toContain('850');
    expect(text).toContain('Jordan Sample');
  });

  it('rewrites LibreOffice content with operators glued together', async () => {
    const view = openView('libreoffice.pdf');
    const { report, pdf } = await saved([edit(view, '1250', '1300')]);
    expect(report.lines.filter((l) => l.covered)).toEqual([]);
    const text = pdftotext(pdf);
    expect(text).toContain('1300');
    expect(text).not.toContain('1250');
    expect(containsText(pdf, '1250')).toBe(false);
    expect(text).toContain('Paid by transfer.');
  });

  it('reports digits missing from a handwriting subset instead of hiding the swap', async () => {
    const view = openView('chrome.pdf');
    const { report, pdf } = await saved([edit(view, '850', '920')]);
    expect(report.lines[0]?.substituted).toBe('92');
    expect(pdftotext(pdf)).not.toContain('850');
  });

  it('warns when a letter is missing from the embedded subset', async () => {
    const view = openView('libreoffice.pdf');
    const { report } = await saved([edit(view, 'Durand', 'Quixwz')]);
    const substituted = report.lines.map((l) => l.substituted).join('');
    expect(substituted).toMatch(/[Qxwz]/);
  });

  it('removes Helvetica text without moving the rest (standard font, no embedded widths)', async () => {
    const view = openView('secret.pdf');
    const { report, pdf } = await saved([edit(view, 'Jordan Sample', 'J. S.')]);
    expect(report.lines.filter((l) => l.covered)).toEqual([]);
    expect(containsText(pdf, 'Jordan')).toBe(false);
    expect(pdftotext(pdf)).not.toContain('Jordan');
  });
});
