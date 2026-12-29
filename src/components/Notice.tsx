import type { ReactNode } from 'react';

type Tone = 'info' | 'warn' | 'error' | 'ok';

/** Errors interrupt screen readers; other notices wait their turn. */
export function Notice({ tone = 'info', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {title && <p className="notice-title">{title}</p>}
      <div>{children}</div>
    </div>
  );
}
