export interface Point {
  x: number;
  y: number;
}
/** Top left, top right, bottom right, bottom left. Coordinates from 0 to 1. */
export type Corners = [Point, Point, Point, Point];

export const FULL: Corners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export function area(corners: Corners): number {
  let sum = 0;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4] as Point;
    sum += a.x * b.y - b.x * a.y;
  });
  return sum / 2;
}

/** Four corners in order, turning the same way, around a real surface. */
export function isUsable(corners: Corners): boolean {
  const turns = corners.every((a, i) => {
    const b = corners[(i + 1) % 4] as Point;
    const c = corners[(i + 2) % 4] as Point;
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > 0;
  });
  return turns && area(corners) > 0.01;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Size of the straightened page: the longest of each pair of opposite sides. */
export function flatSize(corners: Corners, width: number, height: number, maxSide: number) {
  const [tl, tr, br, bl] = corners.map((p) => ({ x: p.x * width, y: p.y * height })) as Corners;
  const w = Math.max(distance(tl, tr), distance(bl, br));
  const h = Math.max(distance(tl, bl), distance(tr, br));
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Maps the unit square onto the four corners, with perspective (Heckbert, 1989). */
export function perspective([p0, p1, p2, p3]: Corners): (u: number, v: number) => Point {
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  const a = p1.x - p0.x + g * p1.x;
  const b = p3.x - p0.x + h * p3.x;
  const d = p1.y - p0.y + g * p1.y;
  const e = p3.y - p0.y + h * p3.y;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return { x: (a * u + b * v + p0.x) / w, y: (d * u + e * v + p0.y) / w };
  };
}
