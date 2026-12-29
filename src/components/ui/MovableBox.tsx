import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { clampBox, type Box } from '../../lib/pdf/geometry';
import type { PageGeometry } from './PageCanvas';

const STEP = 4;
/** Corners by compass point. */
export type Handle = 'nw' | 'ne' | 'se' | 'sw';

interface Props {
  box: Box;
  geometry: PageGeometry;
  label: string;
  describedBy: string;
  className?: string;
  keepRatio?: boolean;
  minSize?: number;
  handles?: readonly Handle[];
  /** Takes the focus when it appears, after being placed from the keyboard. */
  focusOnMount?: boolean;
  onChange: (box: Box) => void;
  onRemove?: () => void;
  children?: ReactNode;
}

/**
 * A box on a page. Drag to move, drag the handle to resize; arrow keys move, Shift and arrow keys
 * resize, Delete removes. Coordinates are points.
 */
export function MovableBox({
  box,
  geometry,
  label,
  describedBy,
  className = '',
  keepRatio = false,
  minSize = 8,
  handles = ['se'],
  focusOnMount = false,
  onChange,
  onRemove,
  children,
}: Props) {
  const element = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; start: Box; handle?: Handle } | null>(null);
  const { scale } = geometry;

  useEffect(() => {
    if (focusOnMount) element.current?.focus();
    // Only when the box appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resized(from: Box, dx: number, dy: number): Box {
    if (!keepRatio) return clampBox({ ...from, width: from.width + dx, height: from.height + dy }, geometry, minSize);
    const ratio = from.width / from.height;
    const largest = Math.min(geometry.width - from.x, (geometry.height - from.y) * ratio);
    const width = Math.min(Math.max(from.width + dx, minSize * Math.max(1, ratio)), largest);
    return { ...from, width, height: width / ratio };
  }

  /** The corner opposite to the pulled one stays in place. */
  function pulled(from: Box, handle: Handle, dx: number, dy: number): Box {
    if (handle === 'se') return resized(from, dx, dy);
    const right = from.x + from.width;
    const bottom = from.y + from.height;
    const x = handle.includes('w') ? Math.min(Math.max(from.x + dx, 0), right - minSize) : from.x;
    const y = handle.includes('n') ? Math.min(Math.max(from.y + dy, 0), bottom - minSize) : from.y;
    const width = handle.includes('w') ? right - x : from.width + dx;
    const height = handle.includes('n') ? bottom - y : from.height + dy;
    return {
      ...from,
      x,
      y,
      width: Math.min(Math.max(width, minSize), geometry.width - x),
      height: Math.min(Math.max(height, minSize), geometry.height - y),
    };
  }

  function onKeyDown(event: KeyboardEvent) {
    const dx = event.key === 'ArrowLeft' ? -STEP : event.key === 'ArrowRight' ? STEP : 0;
    const dy = event.key === 'ArrowUp' ? -STEP : event.key === 'ArrowDown' ? STEP : 0;
    if (dx || dy) {
      event.preventDefault();
      if (event.shiftKey) onChange(resized(box, keepRatio ? dx + dy : dx, dy));
      else onChange(clampBox({ ...box, x: box.x + dx, y: box.y + dy }, geometry, minSize));
    } else if (onRemove && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault();
      onRemove();
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    const handle = (event.target as HTMLElement).dataset.handle as Handle | undefined;
    drag.current = { x: event.clientX, y: event.clientY, start: box, handle };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const from = drag.current;
    if (!from) return;
    const dx = (event.clientX - from.x) / scale;
    const dy = (event.clientY - from.y) / scale;
    const { start } = from;
    onChange(
      from.handle
        ? pulled(start, from.handle, dx, dy)
        : clampBox({ ...start, x: start.x + dx, y: start.y + dy }, geometry, minSize),
    );
  }

  const end = (event: PointerEvent) => {
    event.stopPropagation();
    drag.current = null;
  };

  return (
    <div
      ref={element}
      className={`box ${className}`}
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      tabIndex={0}
      style={{ left: box.x * scale, top: box.y * scale, width: box.width * scale, height: box.height * scale }}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {children}
      {handles.map((handle) => (
        <span key={handle} className="box-handle" data-handle={handle} aria-hidden="true" />
      ))}
    </div>
  );
}
