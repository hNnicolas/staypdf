import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Box } from '../lib/geometry';
import type { PageGeometry } from './PageCanvas';

const STEP = 4;
const MIN = 8;

function clamp(box: Box, g: PageGeometry): Box {
  const width = Math.min(Math.max(box.width, MIN), g.width);
  const height = Math.min(Math.max(box.height, MIN), g.height);
  return {
    ...box,
    width,
    height,
    x: Math.min(Math.max(box.x, 0), g.width - width),
    y: Math.min(Math.max(box.y, 0), g.height - height),
  };
}

/**
 * A box on a page: drag to move (finger, pen or mouse), arrow keys to move, Shift + arrows to
 * resize, Delete to remove. Coordinates are points; the screen scale comes from `geometry`.
 */
export function MovableBox({
  box,
  geometry,
  label,
  className,
  keepRatio = false,
  describedBy,
  onChange,
  onRemove,
  children,
}: {
  box: Box;
  geometry: PageGeometry;
  label: string;
  className: string;
  keepRatio?: boolean;
  describedBy?: string;
  onChange: (box: Box) => void;
  onRemove: () => void;
  children?: ReactNode;
}) {
  const drag = useRef<{ x: number; y: number; start: Box; resize: boolean } | null>(null);
  const s = geometry.scale;

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      const [dx, dy] = move;
      if (event.shiftKey) {
        const width = box.width + (keepRatio ? dx + dy : dx) * STEP;
        const height = keepRatio ? (width * box.height) / box.width : box.height + dy * STEP;
        onChange(clamp({ ...box, width, height }, geometry));
      } else {
        onChange(clamp({ ...box, x: box.x + dx * STEP, y: box.y + dy * STEP }, geometry));
      }
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      onRemove();
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    const resize = (event.target as HTMLElement).dataset.handle === 'resize';
    drag.current = { x: event.clientX, y: event.clientY, start: box, resize };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = (event.clientX - d.x) / s;
    const dy = (event.clientY - d.y) / s;
    if (d.resize) {
      const width = d.start.width + dx;
      const height = keepRatio ? (width * d.start.height) / d.start.width : d.start.height + dy;
      onChange(clamp({ ...d.start, width, height }, geometry));
    } else {
      onChange(clamp({ ...d.start, x: d.start.x + dx, y: d.start.y + dy }, geometry));
    }
  }

  return (
    <div
      className={`box ${className}`}
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      tabIndex={0}
      style={{ left: box.x * s, top: box.y * s, width: box.width * s, height: box.height * s }}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {children}
      <span className="box-handle" data-handle="resize" aria-hidden="true" />
    </div>
  );
}
