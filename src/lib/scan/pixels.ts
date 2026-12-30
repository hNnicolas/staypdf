import { FULL, area, isUsable, perspective, type Corners, type Point } from './geometry';

/** RGBA pixels, like `ImageData`. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const lightAt = (data: Uint8ClampedArray, i: number) =>
  0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);

/** Otsu: the threshold that best separates dark from light. */
function threshold(light: Uint8ClampedArray): number {
  const histogram = new Array<number>(256).fill(0);
  for (const value of light) histogram[value] = (histogram[value] ?? 0) + 1;
  const total = light.length;
  const sum = histogram.reduce((all, count, value) => all + count * value, 0);
  let [best, bestScore, below, belowSum] = [128, 0, 0, 0];
  for (let value = 0; value < 256; value++) {
    const count = histogram[value] ?? 0;
    below += count;
    belowSum += count * value;
    if (below === 0 || below === total) continue;
    const gap = belowSum / below - (sum - belowSum) / (total - below);
    const score = below * (total - below) * gap * gap;
    if (score > bestScore) [best, bestScore] = [value, score];
  }
  return best;
}

/** Pixels of the largest light area, by flood fill. */
function largestLightArea(light: Uint8ClampedArray, width: number, height: number): number[] {
  const limit = threshold(light);
  const seen = new Uint8Array(light.length);
  let largest: number[] = [];
  for (let start = 0; start < light.length; start++) {
    if (seen[start] || (light[start] ?? 0) <= limit) continue;
    const found = [start];
    seen[start] = 1;
    for (let at = 0; at < found.length; at++) {
      const i = found[at] ?? 0;
      const x = i % width;
      const next = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const j of next) {
        if (j < 0 || j >= width * height || seen[j] || (light[j] ?? 0) <= limit) continue;
        seen[j] = 1;
        found.push(j);
      }
    }
    if (found.length > largest.length) largest = found;
  }
  return largest;
}

/**
 * Finds a sheet of paper lighter than what surrounds it, on a small image. A proposal only: the
 * person adjusts the corners. Returns the whole picture when nothing convincing is found.
 */
export function findPaper({ data, width, height }: Pixels): Corners {
  const light = new Uint8ClampedArray(width * height);
  for (let i = 0; i < light.length; i++) light[i] = lightAt(data, i * 4);
  const sheet = largestLightArea(light, width, height);
  if (sheet.length < width * height * 0.12) return FULL;
  const extreme = (score: (x: number, y: number) => number): Point => {
    let best = 0;
    let bestScore = -Infinity;
    for (const i of sheet) {
      const value = score(i % width, Math.floor(i / width));
      if (value > bestScore) [best, bestScore] = [i, value];
    }
    return { x: (best % width) / (width - 1), y: Math.floor(best / width) / (height - 1) };
  };
  const corners: Corners = [
    extreme((x, y) => -x - y),
    extreme((x, y) => x - y),
    extreme((x, y) => x + y),
    extreme((x, y) => y - x),
  ];
  // Text makes holes in the light area, so it covers less than its outline; much more means it is not a sheet.
  const cover = sheet.length / (width * height) / area(corners);
  return isUsable(corners) && cover > 0.6 && cover < 1.08 ? corners : FULL;
}

/** Straightens the area between the corners, with bilinear sampling. */
export function straighten(source: Pixels, corners: Corners, width: number, height: number): Pixels {
  const out = new Uint8ClampedArray(width * height * 4);
  const { data } = source;
  const map = perspective(corners);
  const maxX = source.width - 1;
  const maxY = source.height - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = map((x + 0.5) / width, (y + 0.5) / height);
      const sx = Math.min(Math.max(from.x * source.width - 0.5, 0), maxX);
      const sy = Math.min(Math.max(from.y * source.height - 0.5, 0), maxY);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const a = (y0 * source.width + x0) * 4;
      const b = x0 < maxX ? a + 4 : a;
      const down = y0 < maxY ? source.width * 4 : 0;
      const to = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = (data[a + c] ?? 0) * (1 - fx) + (data[b + c] ?? 0) * fx;
        const bottom = (data[a + down + c] ?? 0) * (1 - fx) + (data[b + down + c] ?? 0) * fx;
        out[to + c] = top * (1 - fy) + bottom * fy;
      }
      out[to + 3] = 255;
    }
  }
  return { data: out, width, height };
}

const BLOCKS = 8;
const BLOCK_SIDE = 100;

/**
 * Tells a paper from an ordinary photo: on paper, most of each block is as light as its background,
 * even under a shadow. Dense text gives 0.73 and more, rooms and objects 0.55 and less.
 */
export function isPaper(source: Pixels, corners: Corners): boolean {
  const side = BLOCKS * BLOCK_SIDE;
  const { data } = straighten(source, corners, side, side);
  let background = 0;
  for (let block = 0; block < BLOCKS * BLOCKS; block++) {
    const left = (block % BLOCKS) * BLOCK_SIDE;
    const top = Math.floor(block / BLOCKS) * BLOCK_SIDE;
    const values = new Float32Array(BLOCK_SIDE * BLOCK_SIDE);
    for (let i = 0; i < values.length; i++) {
      const x = left + (i % BLOCK_SIDE);
      const y = top + Math.floor(i / BLOCK_SIDE);
      values[i] = lightAt(data, (y * side + x) * 4);
    }
    values.sort();
    const limit = (values[Math.floor(values.length * 0.85)] ?? 0) * 0.9;
    background += values.reduce((count, value) => (value > limit ? count + 1 : count), 0);
  }
  return background / (side * side) > 0.65;
}

const GRID = 32;

/** Whitens the paper and evens out shadows: each pixel is compared with the paper around it. */
export function whitenPaper({ data, width, height }: Pixels): void {
  const cell = Math.max(8, Math.ceil(Math.max(width, height) / GRID));
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const paper = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const values: number[] = [];
      for (let y = row * cell; y < Math.min(height, (row + 1) * cell); y += 2) {
        for (let x = column * cell; x < Math.min(width, (column + 1) * cell); x += 2) {
          values.push(lightAt(data, (y * width + x) * 4));
        }
      }
      values.sort((a, b) => a - b);
      paper[row * columns + column] = values[Math.floor(values.length * 0.85)] ?? 255;
    }
  }
  // A dark picture on the page is not a shadow: do not turn it white.
  const floor = paper.reduce((a, b) => Math.max(a, b), 1) * 0.5;
  const at = (column: number, row: number) =>
    Math.max(floor, paper[Math.min(rows - 1, row) * columns + Math.min(columns - 1, column)] ?? 255);
  for (let y = 0; y < height; y++) {
    const gy = Math.max(0, y / cell - 0.5);
    const row = Math.floor(gy);
    const fy = gy - row;
    for (let x = 0; x < width; x++) {
      const gx = Math.max(0, x / cell - 0.5);
      const column = Math.floor(gx);
      const fx = gx - column;
      const top = at(column, row) * (1 - fx) + at(column + 1, row) * fx;
      const bottom = at(column, row + 1) * (1 - fx) + at(column + 1, row + 1) * fx;
      const white = top * (1 - fy) + bottom * fy;
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) data[i + c] = (((data[i + c] ?? 0) / white - 0.2) / 0.72) * 255;
    }
  }
}
