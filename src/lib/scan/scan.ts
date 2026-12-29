import type { JobMap, ScannedPage } from '../pdf/jobs';
import { flatSize, type Corners } from './geometry';
import { findPaper, straighten, whitenPaper, type Pixels } from './pixels';

/** Around 240 dots per inch on an A4 page. */
const MAX_SIDE = 2800;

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

export async function cornersOf(picture: Blob): Promise<Corners> {
  return findPaper(await read(picture, 320));
}

export async function scanPage({ picture, corners, look }: JobMap['straighten']['input']): Promise<ScannedPage> {
  const source = await read(picture, 4000);
  const { width, height } = flatSize(corners, source.width, source.height, MAX_SIDE);
  const page = straighten(source, corners, width, height);
  if (look === 'document') whitenPaper(page);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no_canvas');
  context.putImageData(new ImageData(page.data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), width, height };
}
