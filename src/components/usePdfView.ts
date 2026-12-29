import { useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { openForView } from '../lib/render';
import type { PdfFile } from './context';

export type ViewState = { status: 'loading' } | { status: 'ready'; doc: PDFDocumentProxy } | { status: 'error' };

/** A pdf.js document for display, destroyed when the screen closes. Callers key their screen by file. */
export function usePdfView(file: PdfFile | null): ViewState {
  const [state, setState] = useState<ViewState>({ status: 'loading' });
  useEffect(() => {
    if (!file) return;
    let alive = true;
    let doc: PDFDocumentProxy | undefined;
    openForView(file.bytes, file.password).then(
      (opened) => {
        doc = opened;
        if (alive) setState({ status: 'ready', doc: opened });
        else void opened.loadingTask.destroy();
      },
      () => alive && setState({ status: 'error' }),
    );
    return () => {
      alive = false;
      void doc?.loadingTask.destroy();
    };
  }, [file]);
  return state;
}
