import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'ok' | 'warn' | 'error';
const ICONS: Record<Tone, IconName> = { info: 'info', ok: 'check', warn: 'warn', error: 'error' };

/** Errors interrupt screen readers; `live` notices are read when they appear; others are plain text. */
export function Notice({ tone = 'info', live, children }: { tone?: Tone; live?: boolean; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : live ? 'status' : undefined}>
      <Icon name={ICONS[tone]} />
      <div className="notice-body">{children}</div>
    </div>
  );
}
