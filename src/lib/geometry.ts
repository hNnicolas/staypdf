/** A box on a page as displayed: points, origin at the top left of the visible page. */
export interface Box {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where to draw so the result looks upright on a page displayed with `rotation`. */
export interface Placement {
  page: number;
  /** User space point under the displayed bottom-left corner of the box. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ToPdfPoint = (x: number, y: number) => [number, number];

/** `toPdf` is pdf.js `viewport.convertToPdfPoint` at scale 1: it handles rotation and cropping. */
export function toPlacement(box: Box, toPdf: ToPdfPoint): Placement {
  const [x, y] = toPdf(box.x, box.y + box.height);
  return { page: box.page, x, y, width: box.width, height: box.height };
}
