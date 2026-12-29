import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  decodePDFRawStream,
} from '@cantoo/pdf-lib';
import type { CompressLevel } from './jobs';

const SETTINGS: Record<CompressLevel, { maxSide: number; quality: number }> = {
  best: { maxSide: 2800, quality: 0.85 },
  balanced: { maxSide: 1600, quality: 0.7 },
  small: { maxSide: 1100, quality: 0.55 },
};
const MAX_PIXELS = 60_000_000;
/** Below this an image weighs too little to be worth touching, or to mention. */
const MIN_BYTES = 20_000;

const name = (text: string) => PDFName.of(text);
const numberOf = (dict: PDFDict, key: string) => {
  const value = dict.lookup(name(key));
  return value instanceof PDFNumber ? value.asNumber() : undefined;
};

function filters(dict: PDFDict): string[] {
  const filter = dict.lookup(name('Filter'));
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) return filter.asArray().map((f) => (f instanceof PDFName ? f.decodeText() : ''));
  return [];
}

/** 3 for RGB, 1 for gray, undefined for anything else (CMYK, palettes, spot colours). */
function channels(dict: PDFDict): 1 | 3 | undefined {
  const space = dict.lookup(name('ColorSpace'));
  if (space === name('DeviceRGB') || space === name('CalRGB')) return 3;
  if (space === name('DeviceGray') || space === name('CalGray')) return 1;
  if (!(space instanceof PDFArray)) return undefined;
  const kind = space.lookup(0);
  if (kind === name('CalRGB')) return 3;
  if (kind === name('CalGray')) return 1;
  if (kind !== name('ICCBased')) return undefined;
  const profile = space.lookup(1);
  const n = profile instanceof PDFRawStream ? numberOf(profile.dict, 'N') : undefined;
  return n === 3 || n === 1 ? n : undefined;
}

/** Reverses the PNG row filters used by `/Predictor` 10 to 15. */
export function undoPngPredictor(data: Uint8Array, rowBytes: number, bpp: number): Uint8Array {
  const rows = Math.floor(data.length / (rowBytes + 1));
  const out = new Uint8Array(rows * rowBytes);
  for (let row = 0; row < rows; row++) {
    const from = row * (rowBytes + 1);
    const to = row * rowBytes;
    const type = data[from] ?? 0;
    for (let i = 0; i < rowBytes; i++) {
      const left = i >= bpp ? (out[to + i - bpp] ?? 0) : 0;
      const up = row > 0 ? (out[to + i - rowBytes] ?? 0) : 0;
      const corner = row > 0 && i >= bpp ? (out[to + i - rowBytes - bpp] ?? 0) : 0;
      let guess = 0;
      if (type === 1) guess = left;
      else if (type === 2) guess = up;
      else if (type === 3) guess = (left + up) >> 1;
      else if (type === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[to + i] = (data[from + 1 + i] ?? 0) + guess;
    }
  }
  return out;
}

/** Screenshots, charts and line art have few colours and suffer from JPEG: they stay lossless. */
export function looksLikePhoto(pixels: Uint8ClampedArray): boolean {
  const colors = new Set<number>();
  const step = Math.max(1, Math.floor(pixels.length / 4 / 20_000)) * 4;
  let seen = 0;
  for (let i = 0; i < pixels.length; i += step) {
    colors.add(((pixels[i] ?? 0) << 16) | ((pixels[i + 1] ?? 0) << 8) | (pixels[i + 2] ?? 0));
    seen++;
  }
  return colors.size > Math.min(200, seen / 20);
}

function rawPixels(stream: PDFRawStream, width: number, height: number, n: 1 | 3): ImageData | undefined {
  const { dict } = stream;
  if (numberOf(dict, 'BitsPerComponent') !== 8) return undefined;
  const lookup = dict.lookup(name('DecodeParms'));
  const parms = lookup instanceof PDFArray ? lookup.lookup(0) : lookup;
  const predictor = parms instanceof PDFDict ? (numberOf(parms, 'Predictor') ?? 1) : 1;
  let data = decodePDFRawStream(stream).decode();
  if (predictor >= 10) data = undoPngPredictor(data, width * n, n);
  else if (predictor !== 1) return undefined;
  if (data.length < width * height * n) return undefined;
  const image = new ImageData(width, height);
  for (let i = 0, j = 0; i < width * height; i++, j += n) {
    image.data[i * 4] = data[j] ?? 0;
    image.data[i * 4 + 1] = data[n === 3 ? j + 1 : j] ?? 0;
    image.data[i * 4 + 2] = data[n === 3 ? j + 2 : j] ?? 0;
    image.data[i * 4 + 3] = 255;
  }
  return image;
}

async function decode(stream: PDFRawStream): Promise<ImageBitmap | 'keep' | undefined> {
  const { dict } = stream;
  const width = numberOf(dict, 'Width') ?? 0;
  const height = numberOf(dict, 'Height') ?? 0;
  const n = channels(dict);
  if (!n || width * height === 0 || width * height > MAX_PIXELS) return undefined;
  if (dict.has(name('Decode')) || dict.has(name('Mask'))) return undefined;
  const [filter, ...more] = filters(dict);
  if (more.length > 0) return undefined;
  if (filter === 'DCTDecode') {
    return createImageBitmap(new Blob([stream.contents as BlobPart], { type: 'image/jpeg' }));
  }
  if (filter !== 'FlateDecode') return undefined;
  const pixels = rawPixels(stream, width, height, n);
  if (!pixels) return undefined;
  return looksLikePhoto(pixels.data) ? createImageBitmap(pixels) : 'keep';
}

async function encode(bitmap: ImageBitmap, level: CompressLevel) {
  const { maxSide, quality } = SETTINGS[level];
  const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no_canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  return { data: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/** Re-encodes photos smaller, in place. An image is only replaced by a lighter one. */
export async function shrinkImages(
  doc: PDFDocument,
  level: CompressLevel,
  onProgress: (done: number, total: number) => void,
): Promise<{ replaced: number; skipped: number }> {
  const images: [PDFRef, PDFRawStream][] = [];
  const masks = new Set<string>();
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.lookup(name('Subtype')) !== name('Image')) continue;
    images.push([ref, obj]);
    for (const key of ['SMask', 'Mask']) {
      const mask = obj.dict.get(name(key));
      if (mask instanceof PDFRef) masks.add(mask.toString());
    }
  }
  let replaced = 0;
  let skipped = 0;
  for (const [i, [ref, stream]] of images.entries()) {
    onProgress(i, images.length);
    if (stream.contents.length < MIN_BYTES || masks.has(ref.toString()) || stream.dict.has(name('ImageMask'))) continue;
    let bitmap: Awaited<ReturnType<typeof decode>>;
    try {
      bitmap = await decode(stream);
    } catch {
      // A picture the browser cannot read is kept as it is.
      bitmap = undefined;
    }
    if (bitmap === 'keep') continue;
    if (!bitmap) {
      skipped++;
      continue;
    }
    const next = await encode(bitmap, level);
    bitmap.close();
    if (next.data.length >= stream.contents.length * 0.95) continue;
    const dict = stream.dict.clone(doc.context);
    dict.set(name('Width'), PDFNumber.of(next.width));
    dict.set(name('Height'), PDFNumber.of(next.height));
    dict.set(name('ColorSpace'), name('DeviceRGB'));
    dict.set(name('BitsPerComponent'), PDFNumber.of(8));
    dict.set(name('Filter'), name('DCTDecode'));
    dict.set(name('Length'), PDFNumber.of(next.data.length));
    dict.delete(name('DecodeParms'));
    doc.context.assign(ref, PDFRawStream.of(dict, next.data));
    replaced++;
  }
  onProgress(images.length, images.length);
  return { replaced, skipped };
}
