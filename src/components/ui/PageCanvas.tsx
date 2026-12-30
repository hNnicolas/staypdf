import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { renderPage } from '../../lib/pdf/render';

export interface PageGeometry {
  /** Displayed size in points. */
  width: number;
  height: number;
  /** CSS pixels per point on screen. */
  scale: number;
  /** pdf.js viewport at scale 1, for `convertToPdfPoint`. */
  viewport: PageViewport;
}

export function useWidth<T extends HTMLElement>() {
  const element = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!element.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element.current);
    return () => observer.disconnect();
  }, []);
  return [element, width] as const;
}

interface Props {
  doc: PDFDocumentProxy;
  index: number;
  label: string;
  /** Changes when the same page must be drawn again. */
  version?: number;
  children?: (geometry: PageGeometry) => ReactNode;
  onGeometry?: (geometry: PageGeometry) => void;
}

/** One page drawn to fit its container; children are laid over it in CSS pixels. */
export function PageCanvas({ doc, index, label, version, children, onGeometry }: Props) {
  const [box, width] = useWidth<HTMLDivElement>();
  const [shown, setShown] = useState<{ index: number; geometry: PageGeometry; src?: string } | null>(null);

  useEffect(() => {
    if (width === 0) return;
    let alive = true;
    let url = '';
    void (async () => {
      const page = await doc.getPage(index + 1);
      const viewport = page.getViewport({ scale: 1 });
      const scale = width / viewport.width;
      const geometry = { width: viewport.width, height: viewport.height, scale, viewport };
      if (!alive) return;
      setShown((old) => ({ index, geometry, src: old?.index === index ? old.src : undefined }));
      onGeometry?.(geometry);
      const canvas = await renderPage(page, scale);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      canvas.width = 0;
      page.cleanup();
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setShown({ index, geometry, src: url });
    })().catch(() => {
      // The document was closed while drawing.
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // onGeometry is a callback prop: a new identity must not redraw the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, index, width, version]);

  const current = shown?.index === index ? shown : null;
  return (
    <div
      className="page"
      ref={box}
      style={current ? { aspectRatio: `${current.geometry.width} / ${current.geometry.height}` } : undefined}
    >
      {current?.src ? (
        <img src={current.src} alt={label} draggable={false} />
      ) : (
        <div className="page-loading" role="img" aria-label={label} />
      )}
      {current && children?.(current.geometry)}
    </div>
  );
}
