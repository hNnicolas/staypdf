import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface Piece {
  str: string;
  hasEOL: boolean;
  height: number;
  transform: number[];
}

/** Puts back the lines, and a blank line where the page leaves a larger gap. */
export function joinPieces(pieces: Piece[]): string {
  let text = '';
  let last: { y: number; height: number } | undefined;
  for (const { str, hasEOL, height, transform } of pieces) {
    const y = transform[5] ?? 0;
    if (str.trim() !== '') {
      if (last) {
        const gap = Math.abs(last.y - y);
        const line = Math.max(last.height, height, 1);
        if (gap > line * 0.6 && !text.endsWith('\n')) text += '\n';
        if (gap > line * 1.7 && !text.endsWith('\n\n')) text += '\n';
      }
      last = { y, height };
    }
    text += str;
    if (hasEOL && !text.endsWith('\n')) text += '\n';
  }
  return text
    .replaceAll('\0', '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function pageText(page: PDFPageProxy): Promise<string> {
  const { items } = await page.getTextContent();
  const text = joinPieces(items.filter((item): item is typeof item & Piece => 'str' in item));
  page.cleanup();
  return text;
}
