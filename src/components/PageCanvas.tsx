import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { renderPage } from '../lib/render';

export interface PageGeometry {
  /** Displayed size in points. */
  width: number;
  height: number;
  /** CSS pixels per point on screen. */
  scale: number;
  /** pdf.js viewport at scale 1, for `convertToPdfPoint`. */
  viewport: PageViewport;
}

/** One page drawn to fit its container; children are laid over it in CSS pixels. */
export function PageCanvas({
  doc,
  index,
  label,
  imageSrc,
  children,
  onGeometry,
}: {
  doc: PDFDocumentProxy;
  index: number;
  label: string;
  /** Show this image instead of rendering with pdf.js (live preview). */
  imageSrc?: string;
  children?: (geometry: PageGeometry) => ReactNode;
  onGeometry?: (geometry: PageGeometry) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [geometry, setGeometry] = useState<PageGeometry | null>(null);
  const [src, setSrc] = useState('');

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (width === 0) return;
    let alive = true;
    let url = '';
    void (async () => {
      const page = await doc.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const next = { width: base.width, height: base.height, scale, viewport: base };
      if (!alive) return;
      setGeometry(next);
      onGeometry?.(next);
      if (imageSrc) return;
      const { canvas } = await renderPage(page, scale);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      canvas.width = 0;
      page.cleanup();
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // onGeometry is a callback prop; re-rendering for each new identity is not wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, index, width, imageSrc]);

  const shown = imageSrc ?? src;
  return (
    <div
      className="page"
      ref={box}
      style={geometry ? { aspectRatio: `${geometry.width} / ${geometry.height}` } : undefined}
    >
      {shown ? (
        <img src={shown} alt={label} draggable={false} />
      ) : (
        <div className="page-loading" role="img" aria-label={label} />
      )}
      {geometry && children?.(geometry)}
    </div>
  );
}
