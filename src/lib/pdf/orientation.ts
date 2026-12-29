import type { Rotations } from './jobs';
import { openForView } from './render';

interface Run {
  str: string;
  transform: number[];
}

/** Rotation that shows most of the text upright, or undefined for a page without text. */
export function uprightRotation(runs: Run[]): number | undefined {
  const weight = new Map<number, number>();
  for (const { str, transform } of runs) {
    const [a = 0, b = 0] = transform;
    const length = str.trim().length;
    if (length === 0 || (a === 0 && b === 0)) continue;
    const angle = (Math.round((Math.atan2(b, a) * 2) / Math.PI) * 90 + 360) % 360;
    weight.set(angle, (weight.get(angle) ?? 0) + length);
  }
  return [...weight].sort((x, y) => y[1] - x[1])[0]?.[0];
}

export interface Orientation {
  /** What to give the engine, which only reads upright text. */
  upright: Rotations;
  /** What to put back in the saved file. */
  original: Rotations;
}

export async function findSidewaysPages(bytes: Uint8Array): Promise<Orientation> {
  const doc = await openForView(bytes);
  const found: Orientation = { upright: {}, original: {} };
  try {
    for (let i = 0; i < doc.numPages; i++) {
      const page = await doc.getPage(i + 1);
      const content = await page.getTextContent();
      const wanted = uprightRotation(content.items.filter((item): item is typeof item & Run => 'str' in item));
      const current = ((page.rotate % 360) + 360) % 360;
      if (wanted !== undefined && wanted !== current) {
        found.upright[i] = wanted;
        found.original[i] = current;
      }
      page.cleanup();
    }
  } finally {
    await doc.loadingTask.destroy();
  }
  return found;
}
