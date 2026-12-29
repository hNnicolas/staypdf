import type { ToolId } from '../routes';

type Extra =
  | 'lock'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'rotate'
  | 'close'
  | 'undo'
  | 'redo'
  | 'file'
  | 'globe'
  | 'chevron'
  | 'check'
  | 'download';

const PATHS: Record<ToolId | Extra, string> = {
  edit: 'M4 20h4l10-10-4-4L4 16v4zM13.5 6.5l4 4M14 20h6',
  sign: 'M3 17c3-1 4-8 6-8s0 9 2 9 3-5 5-5 1 3 3 3M3 21h18',
  compress: 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5',
  merge: 'M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6M18 3v6a6 6 0 0 1-6 6',
  organize: 'M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z',
  redact: 'M3 6h18v4H3zM3 14h12v4H3zM17 14h4',
  protect: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v2',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M5 12l7 7 7-7',
  left: 'M19 12H5M12 5l-7 7 7 7',
  right: 'M5 12h14M12 5l7 7-7 7',
  rotate: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  close: 'M6 6l12 12M18 6L6 18',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  file: 'M6 2h8l4 4v16H6zM14 2v4h4',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9M12 3c-2.5 2.5-3.5 5.5-3.5 9s1 6.5 3.5 9',
  chevron: 'M6 9l6 6 6-6',
  check: 'M5 12l5 5 9-10',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
};

export type IconName = keyof typeof PATHS;

/** Decorative: the text next to it carries the meaning. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
