import { clampBox, type Box, type Size } from '../../lib/pdf/geometry';

export const SIDES = ['top', 'bottom', 'left', 'right'] as const;
export type Side = (typeof SIDES)[number];
/** What is cut on each side of the displayed page, in points. */
export type Margins = Record<Side, number>;

export const NO_MARGINS: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
/** One centimetre and a bit: a smaller page is surely a mistake. */
export const MIN_SIZE = 36;

/** The kept area. Margins too large for a small page leave the minimum size. */
export function boxFromMargins({ top, right, bottom, left }: Margins, page: Size, index: number): Box {
  const box = { page: index, x: left, y: top, width: page.width - left - right, height: page.height - top - bottom };
  return clampBox(box, page, MIN_SIZE);
}

export function marginsFromBox(box: Box, page: Size): Margins {
  return {
    top: box.y,
    left: box.x,
    right: Math.max(0, page.width - box.x - box.width),
    bottom: Math.max(0, page.height - box.y - box.height),
  };
}
