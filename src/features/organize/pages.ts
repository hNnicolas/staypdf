export interface PageItem {
  key: number;
  source: number;
  page: number;
  /** Degrees added to the page, clockwise. */
  turn: number;
}

/** Moves the chosen pages together, so that the first one lands at `position`, counted from 1. */
export function moveTo(items: PageItem[], keys: ReadonlySet<number>, position: number): PageItem[] {
  const moved = items.filter(({ key }) => keys.has(key));
  const rest = items.filter(({ key }) => !keys.has(key));
  const at = Math.min(Math.max(1, Math.round(position)), rest.length + 1) - 1;
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}

export function turnRight(items: PageItem[], keys: ReadonlySet<number>): PageItem[] {
  return items.map((item) => (keys.has(item.key) ? { ...item, turn: (item.turn + 90) % 360 } : item));
}
