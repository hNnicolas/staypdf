import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import '@fontsource/caveat/latin-400.css';
import { useApp } from './context';

export interface Signature {
  png: Uint8Array;
  /** Width over height. */
  ratio: number;
  url: string;
}

const INK = '#1f2a7a';

/** Crops a canvas to its inked pixels and returns a transparent PNG. */
async function toSignature(canvas: HTMLCanvasElement): Promise<Signature | null> {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const { width, height } = canvas;
  const data = context.getImageData(0, 0, width, height).data;
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad);
  y1 = Math.min(height - 1, y1 + pad);
  const crop = document.createElement('canvas');
  crop.width = x1 - x0 + 1;
  crop.height = y1 - y0 + 1;
  crop.getContext('2d')?.drawImage(canvas, x0, y0, crop.width, crop.height, 0, 0, crop.width, crop.height);
  const blob = await new Promise<Blob | null>((resolve) => crop.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  return {
    png: new Uint8Array(await blob.arrayBuffer()),
    ratio: crop.width / crop.height,
    url: URL.createObjectURL(blob),
  };
}

export function SignaturePad({ onChange }: { onChange: (signature: Signature | null) => void }) {
  const { t } = useApp();
  const id = useId();
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [name, setName] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [drawn, setDrawn] = useState(false);
  const inked = useRef(false);

  function context() {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return null;
    return { c, ctx };
  }

  function clear() {
    const found = context();
    if (found) found.ctx.clearRect(0, 0, found.c.width, found.c.height);
    setDrawn(false);
    inked.current = false;
    onChange(null);
  }

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const c = event.currentTarget;
    return {
      x: ((event.clientX - rect.left) * c.width) / rect.width,
      y: ((event.clientY - rect.top) * c.height) / rect.height,
    };
  }

  useEffect(() => {
    if (mode !== 'type') return;
    const found = context();
    if (!found) return;
    const { c, ctx } = found;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!name.trim()) {
      onChange(null);
      return;
    }
    let alive = true;
    void document.fonts.load('96px Caveat').then(async () => {
      if (!alive) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = INK;
      ctx.textBaseline = 'middle';
      let size = 120;
      ctx.font = `${size}px Caveat, cursive`;
      while (ctx.measureText(name).width > c.width - 40 && size > 30) {
        size -= 6;
        ctx.font = `${size}px Caveat, cursive`;
      }
      ctx.fillText(name, 20, c.height / 2);
      const signature = await toSignature(c);
      if (alive) onChange(signature);
    });
    return () => {
      alive = false;
    };
    // onChange is stable enough for this effect; it must not re-run on each parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, name]);

  return (
    <div className="pad">
      <fieldset className="segmented">
        <legend className="visually-hidden">{t('sign.style')}</legend>
        {(['draw', 'type'] as const).map((value) => (
          <label key={value} className={mode === value ? 'segment segment-on' : 'segment'}>
            <input
              type="radio"
              name={`${id}-mode`}
              value={value}
              checked={mode === value}
              onChange={() => {
                setMode(value);
                clear();
              }}
            />
            {t(`sign.${value}`)}
          </label>
        ))}
      </fieldset>
      {mode === 'type' && (
        <div className="field">
          <label htmlFor={`${id}-name`}>{t('sign.name')}</label>
          <input
            id={`${id}-name`}
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
        </div>
      )}
      {mode === 'draw' && (
        <p className="hint" id={`${id}-help`}>
          {t('sign.drawHelp')}
        </p>
      )}
      <canvas
        ref={canvas}
        className={mode === 'draw' ? 'pad-canvas' : 'pad-canvas pad-canvas-typed'}
        width={900}
        height={300}
        role="img"
        aria-label={t('sign.drawArea')}
        aria-describedby={mode === 'draw' ? `${id}-help` : undefined}
        onPointerDown={(e) => {
          if (mode !== 'draw') return;
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
        }}
        onPointerMove={(e) => {
          const from = last.current;
          const found = context();
          if (!from || !found || mode !== 'draw') return;
          const to = point(e);
          const { ctx } = found;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5 + Math.min(4, (e.pressure || 0.5) * 4);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
          last.current = to;
          inked.current = true;
          setDrawn(true);
        }}
        onPointerUp={() => {
          last.current = null;
          const c = canvas.current;
          if (c && inked.current) void toSignature(c).then(onChange);
        }}
      />
      {mode === 'draw' && (
        <button type="button" className="button button-quiet" onClick={clear} disabled={!drawn}>
          {t('sign.clear')}
        </button>
      )}
    </div>
  );
}
