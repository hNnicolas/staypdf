import { degrees } from '@cantoo/pdf-lib';
import type { Placement } from './geometry';
import type { Source } from './ops';
import { openPdf } from './pdf';

export interface ImageStamp extends Placement {
  png: Uint8Array;
}

/**
 * Draws images (signatures, initials) into the pages. This is a picture of a signature, not a
 * certified electronic signature.
 */
export async function stampImages(source: Source, stamps: ImageStamp[]): Promise<Uint8Array> {
  const doc = await openPdf(source.bytes, source.password);
  const embedded = new Map<Uint8Array, Awaited<ReturnType<typeof doc.embedPng>>>();
  for (const stamp of stamps) {
    const page = doc.getPage(stamp.page);
    let image = embedded.get(stamp.png);
    if (!image) {
      image = await doc.embedPng(stamp.png);
      embedded.set(stamp.png, image);
    }
    page.drawImage(image, {
      x: stamp.x,
      y: stamp.y,
      width: stamp.width,
      height: stamp.height,
      rotate: degrees(page.getRotation().angle),
    });
  }
  return doc.save({ useObjectStreams: true });
}
