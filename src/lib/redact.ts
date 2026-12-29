import { PDFDocument } from '@cantoo/pdf-lib';
import type { Box } from './geometry';
import type { Source } from './ops';
import { openPdf } from './pdf';
import { openForView, renderPage } from './render';

/** Pixels per point of the image that replaces a redacted page (about 200 dpi). */
const SCALE = 200 / 72;

/**
 * Really removes what is under the boxes: each page with a box is rebuilt as a single image with
 * black rectangles painted in, so its text, images and drawings are gone from the file. Pages
 * without boxes are copied unchanged. The result is a new document.
 */
export async function redact(
  source: Source,
  boxes: Box[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const doc = await openPdf(source.bytes, source.password);
  const view = await openForView(source.bytes, source.password);
  const out = await PDFDocument.create();
  const marked = new Set(boxes.map((b) => b.page));
  const total = doc.getPageCount();
  try {
    for (let index = 0; index < total; index++) {
      onProgress?.(index, total);
      if (!marked.has(index)) {
        const [copy] = await out.copyPages(doc, [index]);
        if (copy) out.addPage(copy);
        continue;
      }
      const page = await view.getPage(index + 1);
      const { canvas, viewport } = await renderPage(page, SCALE, 16_000_000);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no_canvas');
      const width = viewport.width / viewport.scale;
      const height = viewport.height / viewport.scale;
      const pxPerPt = canvas.width / width;
      context.fillStyle = '#000';
      for (const box of boxes.filter((b) => b.page === index)) {
        context.fillRect(box.x * pxPerPt, box.y * pxPerPt, box.width * pxPerPt, box.height * pxPerPt);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      canvas.width = 0;
      page.cleanup();
      if (!blob) throw new Error('encode_failed');
      const image = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      out.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }
  } finally {
    await view.loadingTask.destroy();
  }
  onProgress?.(total, total);
  return out.save({ useObjectStreams: true });
}
