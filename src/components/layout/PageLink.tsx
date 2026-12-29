import type { MouseEvent, ReactNode } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { pathFor, type PageId } from '../../routes';

interface Props {
  to: PageId;
  className?: string;
  current?: boolean;
  /** Replaces the open file; left out, it is kept. */
  file?: PdfFile | null;
  children: ReactNode;
  label?: string;
}

/** A real link that changes screen without reloading, so the open file is kept. */
export function PageLink({ to, className, current, file, children, label }: Props) {
  const { locale, go } = useApp();
  return (
    <a
      className={className}
      href={pathFor(locale, to)}
      aria-current={current ? 'page' : undefined}
      aria-label={label}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        go(to, file);
      }}
    >
      {children}
    </a>
  );
}
