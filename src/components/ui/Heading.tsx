import { useEffect, useRef, type ReactNode } from 'react';

let firstScreen = true;

/**
 * The h1 of a screen. It takes the focus when the screen replaces another one, so keyboard and
 * screen reader users start at the top; on the first page load the browser keeps its own order.
 */
export function Heading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (firstScreen) {
      // Wait a tick: StrictMode mounts twice in development.
      const timer = setTimeout(() => (firstScreen = false));
      return () => clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}
