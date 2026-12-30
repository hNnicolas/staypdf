import { GITHUB, PATHS } from './icon-paths';

export type IconName = keyof typeof PATHS;

interface SvgProps {
  path: string;
  box: number;
  size: number;
  className?: string;
}

function Svg({ path, box, size, className }: SvgProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${box} ${box}`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} />
    </svg>
  );
}

/** Decorative: the text next to it carries the meaning. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <Svg path={PATHS[name]} box={256} size={size} />;
}

/** Only black or white, as GitHub asks. */
export function GitHubMark({ size = 24 }: { size?: number }) {
  return <Svg path={GITHUB} box={24} size={size} className="github-mark" />;
}
