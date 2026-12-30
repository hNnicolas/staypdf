import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useState } from 'react';
import { openForView } from '../../lib/pdf/render';

export type PdfView = { status: 'loading' } | { status: 'ready'; doc: PDFDocumentProxy } | { status: 'error' };

/** A pdf.js document for display, freed when the screen closes. */
export function usePdfView(bytes: Uint8Array): PdfView {
  const [view, setView] = useState<PdfView>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    let doc: PDFDocumentProxy | undefined;
    openForView(bytes).then(
      (opened) => {
        doc = opened;
        if (alive) setView({ status: 'ready', doc: opened });
        else void opened.loadingTask.destroy();
      },
      () => alive && setView({ status: 'error' }),
    );
    return () => {
      alive = false;
      void doc?.loadingTask.destroy();
    };
  }, [bytes]);
  return view;
}
