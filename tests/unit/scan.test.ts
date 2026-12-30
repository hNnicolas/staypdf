import { describe, expect, it } from 'vitest';
import { FULL, flatSize, isUsable, perspective, type Corners } from '../../src/lib/scan/geometry';
import { findPaper, isPaper, straighten, whitenPaper, type Pixels } from '../../src/lib/scan/pixels';

function picture(width: number, height: number, light: (x: number, y: number) => number): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([light(x, y), light(x, y), light(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height };
}
const lightOf = ({ data, width }: Pixels, x: number, y: number) => data[(y * width + x) * 4] ?? -1;

const TILTED: Corners = [
  { x: 0.2, y: 0.1 },
  { x: 0.8, y: 0.2 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.8 },
];

/** Inside the four sides of a tilted sheet. */
const inside = (u: number, v: number) =>
  TILTED.every((a, i) => {
    const b = TILTED[(i + 1) % 4] ?? a;
    return (b.x - a.x) * (v - a.y) - (b.y - a.y) * (u - a.x) >= 0;
  });

describe('perspective', () => {
  it('maps the corners of a page onto the corners of the photo', () => {
    const map = perspective(TILTED);
    const at = [map(0, 0), map(1, 0), map(1, 1), map(0, 1)];
    at.forEach((point, i) => {
      expect(point.x).toBeCloseTo(TILTED[i]?.x ?? NaN);
      expect(point.y).toBeCloseTo(TILTED[i]?.y ?? NaN);
    });
  });

  it('refuses crossed or flat corners', () => {
    const [a, b, c, d] = TILTED;
    expect(isUsable(TILTED)).toBe(true);
    expect(isUsable([b, a, c, d])).toBe(false);
    expect(isUsable([a, a, a, a])).toBe(false);
  });

  it('keeps the proportions and the size limit', () => {
    expect(flatSize(FULL, 3000, 4000, 2000)).toEqual({ width: 1500, height: 2000 });
    expect(flatSize(FULL, 300, 400, 2000)).toEqual({ width: 300, height: 400 });
  });
});

describe('findPaper', () => {
  it('finds a light sheet on a dark table', () => {
    const corners = findPaper(picture(300, 300, (x, y) => (inside(x / 299, y / 299) ? 220 : 50)));
    corners.forEach((point, i) => {
      expect(point.x).toBeCloseTo(TILTED[i]?.x ?? NaN, 1);
      expect(point.y).toBeCloseTo(TILTED[i]?.y ?? NaN, 1);
    });
  });

  it('keeps the whole picture when there is no clear sheet', () => {
    expect(findPaper(picture(100, 100, () => 200))).toEqual(FULL);
    expect(findPaper(picture(100, 100, (x, y) => ((x * 7 + y * 13) % 5 === 0 ? 250 : 20)))).toEqual(FULL);
  });
});

describe('isPaper', () => {
  const text = (x: number, y: number) => y % 20 < 8 && (x * 7) % 11 < 5;

  it('recognises a page of text, even under a shadow', () => {
    expect(
      isPaper(
        picture(800, 1000, (x, y) => (text(x, y) ? 0.2 : 1) * (240 - x * 0.15)),
        FULL,
      ),
    ).toBe(true);
  });

  it('does not take a scene full of shapes for a paper', () => {
    const shapes = (x: number, y: number) => 40 + ((Math.floor(x / 37) * 53 + Math.floor(y / 29) * 91) % 200);
    expect(isPaper(picture(800, 1000, shapes), FULL)).toBe(false);
  });
});

describe('straighten', () => {
  it('fills the page with the sheet', () => {
    const page = straighten(
      picture(300, 300, (x, y) => (inside(x / 299, y / 299) ? 220 : 50)),
      TILTED,
      120,
      160,
    );
    for (const [x, y] of [
      [4, 4],
      [115, 4],
      [115, 155],
      [4, 155],
      [60, 80],
    ] as const) {
      expect(lightOf(page, x, y)).toBeGreaterThan(200);
    }
  });

  it('copies an uncropped picture as it is', () => {
    const source = picture(40, 30, (x, y) => x * 5 + y);
    expect(straighten(source, FULL, 40, 30).data).toEqual(source.data);
  });
});

describe('whitenPaper', () => {
  it('evens out a shadow and keeps the ink dark', () => {
    const ink = (x: number, y: number) => y % 20 === 10 && x % 3 !== 0;
    const page = picture(400, 400, (x, y) => (ink(x, y) ? 0.25 : 1) * (230 - x * 0.25));
    whitenPaper(page);
    for (const x of [15, 200, 390]) expect(lightOf(page, x, 3)).toBeGreaterThan(245);
    for (const x of [16, 200, 391]) expect(lightOf(page, x, 10)).toBeLessThan(60);
  });
});
