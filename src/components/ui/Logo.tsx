/** Same drawing as public/favicon.svg. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path className="logo-page" d="M10 2h33l15 15v41a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z" />
      <path className="logo-fold" d="M43 2v11a4 4 0 0 0 4 4h11z" />
      <path
        className="logo-letter"
        d="M43.5 28c-1-4.5-5.5-7-11.5-7-7 0-11.5 3-11.5 8 0 10 23 6 23 16 0 5-4.5 8-11.5 8-6 0-10.5-2.5-11.5-7"
      />
    </svg>
  );
}
