/** A box on a page as displayed: points, origin at the top left of the visible page. */
export interface Box {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where to draw so the result looks upright on the displayed page. */
export interface Placement {
  page: number;
  /** Page coordinates of the displayed bottom-left corner of the box. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** pdf.js `viewport.convertToPdfPoint` at scale 1: it handles rotation, cropping and page units. */
export type ToPdfPoint = (x: number, y: number) => [number, number];

export function toPlacement(box: Box, toPdf: ToPdfPoint): Placement {
  const [x, y] = toPdf(box.x, box.y + box.height);
  const right = toPdf(box.x + box.width, box.y + box.height);
  const top = toPdf(box.x, box.y);
  return {
    page: box.page,
    x,
    y,
    width: Math.hypot(right[0] - x, right[1] - y),
    height: Math.hypot(top[0] - x, top[1] - y),
  };
}

/** The same area as a rectangle aligned with the page's own axes. */
export function toRect(box: Box, toPdf: ToPdfPoint): Placement {
  const [ax, ay] = toPdf(box.x, box.y);
  const [bx, by] = toPdf(box.x + box.width, box.y + box.height);
  return {
    page: box.page,
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    width: Math.abs(bx - ax),
    height: Math.abs(by - ay),
  };
}

export interface Size {
  width: number;
  height: number;
}

/** Keeps a box inside its page and above a minimum size. */
export function clampBox<T extends Box>(box: T, page: Size, min = 8): T {
  const width = Math.min(Math.max(box.width, min), page.width);
  const height = Math.min(Math.max(box.height, min), page.height);
  return {
    ...box,
    width,
    height,
    x: Math.min(Math.max(box.x, 0), page.width - width),
    y: Math.min(Math.max(box.y, 0), page.height - height),
  };
}
