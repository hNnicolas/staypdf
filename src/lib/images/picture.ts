import { JobError, type ConvertedPicture, type JobMap } from '../pdf/jobs';
import { PICTURE_QUALITY, PICTURE_TYPES } from './formats';
import { openPicture } from './open';

/** What every iPhone can draw. */
const SAFE_PIXELS = 4096 * 4096;
/** Drawings and screenshots: kept without loss inside a PDF. */
const LOSSLESS = ['image/png', 'image/gif', 'image/bmp'];

function draw(bitmap: ImageBitmap, scale: number, opaque: boolean): OffscreenCanvas | null {
  const width = Math.max(1, Math.floor(bitmap.width * scale));
  const height = Math.max(1, Math.floor(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) return null;
  // Above its limit, Safari gives a canvas that silently stays empty.
  context.fillRect(width - 1, height - 1, 1, 1);
  if (context.getImageData(width - 1, height - 1, 1, 1).data[3] !== 255) return null;
  context.clearRect(0, 0, width, height);
  if (opaque) {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/** Drawn again from its pixels: upright, and without the place, date and camera stored in the file. */
export async function convertPicture({ picture, format }: JobMap['picture']['input']): Promise<ConvertedPicture> {
  const { bitmap } = await openPicture(picture).catch(() => {
    throw new JobError('unreadable');
  });
  const type = PICTURE_TYPES[format === 'pdf' ? (LOSSLESS.includes(picture.type) ? 'png' : 'jpg') : format];
  const safe = Math.min(1, Math.sqrt(SAFE_PIXELS / (bitmap.width * bitmap.height)));
  let canvas: OffscreenCanvas | null = null;
  try {
    canvas = draw(bitmap, 1, type === 'image/jpeg');
  } catch {
    // Too large for this device.
  }
  const reduced = canvas === null;
  canvas ??= draw(bitmap, safe, type === 'image/jpeg');
  bitmap.close();
  if (!canvas) throw new JobError('failed');
  const blob = await canvas.convertToBlob({ type, quality: PICTURE_QUALITY });
  if (blob.type !== type) throw new JobError('failed');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), reduced };
}
