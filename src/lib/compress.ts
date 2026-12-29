import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef } from '@cantoo/pdf-lib';
import { openPdf } from './pdf';
import type { Source } from './ops';

export type Level = 'light' | 'medium' | 'strong';

const SETTINGS: Record<Level, { maxSide: number; quality: number }> = {
  light: { maxSide: 2400, quality: 0.82 },
  medium: { maxSide: 1600, quality: 0.7 },
  strong: { maxSide: 1100, quality: 0.55 },
};

export interface CompressResult {
  bytes: Uint8Array;
  images: number;
  recompressed: number;
  /** Images left as they were because their format is not handled yet (CMYK, JPEG 2000, palettes…). */
  skipped: number;
}

function filterNames(dict: PDFDict): string[] {
  const filter = dict.lookup(PDFName.of('Filter'));
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) return filter.asArray().map((f) => (f instanceof PDFName ? f.decodeText() : ''));
  return [];
}

function isRgbOrGray(dict: PDFDict): boolean {
  const cs = dict.lookup(PDFName.of('ColorSpace'));
  if (cs instanceof PDFName) return cs === PDFName.of('DeviceRGB') || cs === PDFName.of('DeviceGray');
  if (cs instanceof PDFArray && cs.lookup(0) === PDFName.of('ICCBased')) {
    const profile = cs.lookup(1);
    const n = profile instanceof PDFRawStream ? profile.dict.lookup(PDFName.of('N')) : undefined;
    return n instanceof PDFNumber && (n.asNumber() === 3 || n.asNumber() === 1);
  }
  return false;
}

async function reencode(jpeg: Uint8Array, maxSide: number, quality: number) {
  const bitmap = await createImageBitmap(new Blob([jpeg as BlobPart], { type: 'image/jpeg' }));
  const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));
  let blob: Blob | null;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    canvas.width = 0;
  }
  bitmap.close();
  if (!blob) return undefined;
  return { data: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/**
 * Re-encodes the photos of a PDF smaller. Text and vector drawings are untouched. An image is only
 * replaced when the new one is smaller.
 */
export async function compress(
  source: Source,
  level: Level,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<CompressResult> {
  const { maxSide, quality } = SETTINGS[level];
  const doc = await openPdf(source.bytes, source.password);
  const images: [PDFRef, PDFRawStream][] = [];
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.lookup(PDFName.of('Subtype')) === PDFName.of('Image')) {
      images.push([ref, obj]);
    }
  }
  let recompressed = 0;
  let skipped = 0;
  for (const [i, [ref, stream]] of images.entries()) {
    signal?.throwIfAborted();
    onProgress?.(i, images.length);
    const { dict } = stream;
    const filters = filterNames(dict);
    const plainJpeg =
      filters.length === 1 &&
      filters[0] === 'DCTDecode' &&
      isRgbOrGray(dict) &&
      !dict.has(PDFName.of('Decode')) &&
      !dict.has(PDFName.of('ImageMask'));
    if (!plainJpeg) {
      if (!dict.has(PDFName.of('ImageMask'))) skipped++;
      continue;
    }
    let result: Awaited<ReturnType<typeof reencode>>;
    try {
      result = await reencode(stream.contents, maxSide, quality);
    } catch {
      // The browser cannot decode this JPEG: keep the original image.
      skipped++;
      continue;
    }
    if (!result || result.data.length >= stream.contents.length) continue;
    const next = dict.clone(doc.context);
    next.set(PDFName.of('Width'), PDFNumber.of(result.width));
    next.set(PDFName.of('Height'), PDFNumber.of(result.height));
    next.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
    next.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
    next.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
    next.delete(PDFName.of('DecodeParms'));
    next.set(PDFName.of('Length'), PDFNumber.of(result.data.length));
    doc.context.assign(ref, PDFRawStream.of(next, result.data));
    recompressed++;
  }
  onProgress?.(images.length, images.length);
  const bytes = await doc.save({ useObjectStreams: true });
  return { bytes, images: images.length, recompressed, skipped };
}
