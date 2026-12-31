import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFRef,
  PDFStream,
  degrees,
} from '@cantoo/pdf-lib';
import type { CropRect, Rotations, Stamp } from './jobs';

export function isPdf(bytes: Uint8Array): boolean {
  return new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-');
}

/** False when the end of the file does not lead to its index: cut or badly transferred files. */
export function hasValidIndex(bytes: Uint8Array): boolean {
  const end = new TextDecoder('latin1').decode(bytes.subarray(-2048));
  const offset = /startxref\s+(\d+)(?![\s\S]*startxref)/.exec(end)?.[1];
  if (offset === undefined) return false;
  const start = Number(offset);
  return /^\s*(xref|\d+\s+\d+\s+obj)/.test(new TextDecoder('latin1').decode(bytes.subarray(start, start + 40)));
}

export function load(bytes: Uint8Array): Promise<PDFDocument> {
  return PDFDocument.load(bytes, { updateMetadata: false });
}

export const write = (doc: PDFDocument) => doc.save({ useObjectStreams: true });

/** True when the form dictionary announces signatures or a field holds one. */
export function hasCertifiedSignature(doc: PDFDocument): boolean {
  const form = doc.catalog.lookup(PDFName.of('AcroForm'));
  if (!(form instanceof PDFDict)) return false;
  const flags = form.lookup(PDFName.of('SigFlags'));
  if (flags instanceof PDFNumber && (flags.asNumber() & 1) === 1) return true;
  const fields = form.lookup(PDFName.of('Fields'));
  if (!(fields instanceof PDFArray)) return false;
  return fields.asArray().some((ref) => {
    const field = doc.context.lookup(ref);
    return (
      field instanceof PDFDict && field.lookup(PDFName.of('FT')) === PDFName.of('Sig') && field.has(PDFName.of('V'))
    );
  });
}

/** Draws pictures (signature, date, short text) upright on the displayed page. */
export async function draw(doc: PDFDocument, stamps: Stamp[]): Promise<void> {
  const embedded = new Map<Uint8Array, Awaited<ReturnType<typeof doc.embedPng>>>();
  for (const { png, page: index, x, y, width, height } of stamps) {
    const page = doc.getPage(index);
    const image = embedded.get(png) ?? (await doc.embedPng(png));
    embedded.set(png, image);
    page.drawImage(image, { x, y, width, height, rotate: degrees(page.getRotation().angle) });
  }
}

export async function stamp(bytes: Uint8Array, stamps: Stamp[]): Promise<Uint8Array> {
  const doc = await load(bytes);
  await draw(doc, stamps);
  return write(doc);
}

export async function crop(bytes: Uint8Array, rects: CropRect[]): Promise<Uint8Array> {
  const doc = await load(bytes);
  for (const { page, x, y, width, height } of rects) doc.getPage(page).setCropBox(x, y, width, height);
  return write(doc);
}

/** One page per JPEG or PNG picture, in the shape of the picture, on A4-sized paper (long side 842 pt). */
export async function fromImages(pictures: Uint8Array[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setProducer('StayPDF');
  doc.setCreator('StayPDF');
  for (const picture of pictures) {
    const image = await (picture[0] === 0x89 ? doc.embedPng(picture) : doc.embedJpg(picture));
    const scale = 842 / Math.max(image.width, image.height);
    const size = { width: image.width * scale, height: image.height * scale };
    doc.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, ...size });
  }
  return write(doc);
}

/** Takes out the objects nothing leads to any more. */
export function removeUnused(doc: PDFDocument): void {
  const { context } = doc;
  const reachable = new Set<string>();
  const stack: PDFObject[] = [context.trailerInfo.Root, context.trailerInfo.Info].filter(
    (o): o is PDFObject => o !== undefined,
  );
  while (stack.length > 0) {
    const obj = stack.pop();
    if (obj instanceof PDFRef) {
      const key = obj.toString();
      if (reachable.has(key)) continue;
      reachable.add(key);
      const target = context.lookup(obj);
      if (target) stack.push(target);
    } else if (obj instanceof PDFDict) {
      for (const [, value] of obj.entries()) stack.push(value);
    } else if (obj instanceof PDFArray) {
      stack.push(...obj.asArray());
    } else if (obj instanceof PDFStream) {
      stack.push(obj.dict);
    }
  }
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!reachable.has(ref.toString())) context.delete(ref);
  }
}

/**
 * Sets page rotations and rewrites the whole file with only the objects still in use. The engine
 * saves incrementally, which leaves the previous text in the file: this is what makes an edit final.
 */
export async function rotateAndClean(bytes: Uint8Array, rotations: Rotations): Promise<Uint8Array> {
  const doc = await load(bytes);
  for (const [page, angle] of Object.entries(rotations)) doc.getPage(Number(page)).setRotation(degrees(angle));
  removeUnused(doc);
  return write(doc);
}
