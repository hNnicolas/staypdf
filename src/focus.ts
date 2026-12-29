let pending = false;

/** After a navigation, the next screen's main heading takes the focus once it is mounted. */
export function requestHeadingFocus(): void {
  pending = true;
  const heading = document.querySelector<HTMLElement>('main h1');
  if (heading) takeHeadingFocus(heading);
}

/** Ref callback for a screen's h1: lazy screens mount after the navigation. */
export function takeHeadingFocus(heading: HTMLElement | null): void {
  if (!pending || !heading) return;
  pending = false;
  heading.focus();
}
