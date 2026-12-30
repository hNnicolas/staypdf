import { PICTURE_QUALITY, PICTURE_TYPES, type PictureFormat } from '../images/formats';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjs: Promise<PdfJs> | undefined;

function loadPdfJs(): Promise<PdfJs> {
  pdfjs ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((mod) => {
    mod.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href;
    return mod;
  });
  return pdfjs;
}

/** Opens a PDF for display. pdf.js gets a copy: it detaches the buffer it is given. */
export async function openForView(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const lib = await loadPdfJs();
  const base = `${location.origin}/pdfjs/${lib.version}/`;
  return lib.getDocument({
    data: bytes.slice(),
    cMapUrl: `${base}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}standard_fonts/`,
    wasmUrl: `${base}wasm/`,
    iccUrl: `${base}iccs/`,
    enableXfa: false,
  }).promise;
}

async function draw(page: PDFPageProxy, scale: number): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('no_canvas');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  // With the answers typed in a form, when there are some.
  const { AnnotationMode } = await loadPdfJs();
  await page.render({ canvas, canvasContext: context, viewport, annotationMode: AnnotationMode.ENABLE_STORAGE })
    .promise;
  return canvas;
}

/** The largest scale, up to the one asked, that stays under a number of pixels. */
function fitScale(page: PDFPageProxy, scale: number, maxPixels: number): number {
  const { width, height } = page.getViewport({ scale });
  return scale * Math.min(1, Math.sqrt(maxPixels / (width * height)));
}

/** Draws a page at `scale` CSS pixels per point, sharp on high density screens. */
export function renderPage(page: PDFPageProxy, scale: number, maxPixels = 4_000_000): Promise<HTMLCanvasElement> {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  return draw(page, fitScale(page, scale * density, maxPixels));
}

/** A page as a picture file, at most as large as every iPhone can draw. */
export async function pageToPicture(
  page: PDFPageProxy,
  dpi: number,
  format: PictureFormat,
): Promise<{ bytes: Uint8Array; reduced: boolean }> {
  const wanted = dpi / 72;
  const scale = fitScale(page, wanted, 4096 * 4096);
  const canvas = await draw(page, scale);
  const type = PICTURE_TYPES[format];
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, PICTURE_QUALITY));
  canvas.width = 0;
  page.cleanup();
  if (blob?.type !== type) throw new Error('no_picture');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), reduced: scale < wanted };
}
