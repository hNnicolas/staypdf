import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useRef, useState } from 'react';
import { renderPage } from '../../lib/pdf/render';

const SIZE = 220;

interface Props {
  doc: PDFDocumentProxy;
  index: number;
  label: string;
  turn: number;
}

/** A small picture of a page, drawn when it comes near the screen. */
export function PageThumb({ doc, index, label, turn }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState('');

  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), {
      rootMargin: '400px',
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let alive = true;
    let url = '';
    void (async () => {
      const page = await doc.getPage(index + 1);
      const { width, height } = page.getViewport({ scale: 1 });
      const canvas = await renderPage(page, SIZE / Math.max(width, height));
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      canvas.width = 0;
      page.cleanup();
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    })().catch(() => {
      // The document was closed while drawing.
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc, index, near]);

  return (
    <div ref={box} className="thumb" data-turn={turn}>
      {src ? <img src={src} alt={label} draggable={false} /> : <div role="img" aria-label={label} />}
    </div>
  );
}
