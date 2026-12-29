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

/** Draws a page at `scale` CSS pixels per point, sharp on high density screens. */
export async function renderPage(page: PDFPageProxy, scale: number, maxPixels = 4_000_000): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const fit = Math.min(1, Math.sqrt(maxPixels / (viewport.width * viewport.height * density * density)));
  const output = page.getViewport({ scale: scale * density * fit });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(output.width));
  canvas.height = Math.max(1, Math.floor(output.height));
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('no_canvas');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport: output }).promise;
  return canvas;
}
