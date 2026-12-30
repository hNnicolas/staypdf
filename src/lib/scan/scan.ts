import type { FoundPage, JobMap, ScannedPage } from '../pdf/jobs';
import { FULL, flatSize } from './geometry';
import { findPaper, isPaper, straighten, whitenPaper, type Pixels } from './pixels';

/** Documents: around 240 dots per inch on an A4 page. Photos: the largest canvas every iPhone accepts. */
const OUTPUT = {
  document: { maxSide: 2800, quality: 0.8 },
  photo: { maxSide: 4096, quality: 0.92 },
};

async function read(picture: Blob, maxSide: number): Promise<Pixels> {
  const bitmap = await createImageBitmap(picture);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no_canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return context.getImageData(0, 0, width, height);
}

export async function findPage(picture: Blob): Promise<FoundPage> {
  const found = findPaper(await read(picture, 320));
  const detail = await read(picture, 1000);
  const corners = [found, FULL].find((area) => isPaper(detail, area));
  return corners ? { corners, look: 'document' } : { corners: FULL, look: 'photo' };
}

export async function scanPage({ picture, corners, look }: JobMap['straighten']['input']): Promise<ScannedPage> {
  const { maxSide, quality } = OUTPUT[look];
  const source = await read(picture, 4096);
  const { width, height } = flatSize(corners, source.width, source.height, maxSide);
  const whole = corners.every((corner, i) => corner.x === FULL[i]?.x && corner.y === FULL[i]?.y);
  const untouched = whole && width === source.width && height === source.height;
  const page = untouched ? source : straighten(source, corners, width, height);
  if (look === 'document') whitenPaper(page);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no_canvas');
  context.putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), width, height };
}
