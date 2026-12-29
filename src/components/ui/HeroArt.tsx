/** A signed sheet with one line being corrected. */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 460 480" aria-hidden="true" focusable="false">
      <path className="art-shadow" d="M66 44h270l72 72v348H66z" />
      <path className="art-sheet" d="M46 24h270l72 72v348H46z" />
      <path className="art-fold" d="M316 24v72h72z" />
      <path className="art-margin" d="M76 26v416" />
      <path className="art-lines" d="M96 150h230M96 184h250M96 218h190M96 286h240M96 320h160" />
      <rect className="art-field" x="86" y="236" width="272" height="32" rx="6" />
      <path className="art-ink" d="M96 84h130M98 252h150" />
      <path className="art-pen" d="M262 243v18" />
      <path className="art-pen" d="M206 400c22-8 30-56 46-56s-8 58 12 58 16-34 32-34 4 30 26 28 20-14 34-16" />
    </svg>
  );
}
