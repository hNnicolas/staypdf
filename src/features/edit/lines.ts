import type { EditLine, EditView, LineEdit } from '../../lib/pdf/engine-types';

/** New text per line, keyed by `page:line`. */
export type Texts = Readonly<Record<string, string>>;
export const keyOf = (page: number, line: number) => `${page}:${line}`;

/** Only the lines whose text really differs from the original. */
export function toEdits(view: EditView, texts: Texts): LineEdit[] {
  return Object.entries(texts).flatMap(([key, text]) => {
    const [page = 0, line = 0] = key.split(':').map(Number);
    const original = view.pages[page]?.lines.find((l) => l.id === line)?.text;
    return original !== undefined && original !== text ? [{ page_index: page, line_id: line, text }] : [];
  });
}

/** Top to bottom, then left to right. */
export function readingOrder(lines: EditLine[]): EditLine[] {
  return [...lines].sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
}

/** The line under a point, or the closest one within `reach`: fingers are less precise than lines are thin. */
export function lineAt(lines: EditLine[], x: number, y: number, reach: number): EditLine | undefined {
  let best: EditLine | undefined;
  let bestDistance = reach;
  for (const line of lines) {
    const { x0, y0, x1, y1 } = line.bbox;
    const distance = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    if (distance > bestDistance || (best && distance === bestDistance)) continue;
    best = line;
    bestDistance = distance;
  }
  return best;
}

let probe: CanvasRenderingContext2D | null | undefined;

/** The engine does not wrap text: a longer line may run into what follows it. */
export function runsLonger(line: EditLine, text: string, font: string | undefined): boolean {
  if (text === line.text) return false;
  probe ??= document.createElement('canvas').getContext('2d');
  if (!probe) return false;
  probe.font = `${line.font_size_pt}px ${font ?? 'sans-serif'}`;
  return probe.measureText(text).width > probe.measureText(line.text).width * 1.04;
}
