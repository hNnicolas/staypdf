// Copies the outlines of the icons in use, so that no icon library is loaded by the site.
import { readFileSync, writeFileSync } from 'node:fs';

/** Name in the app, then file in Phosphor Icons. */
const PHOSPHOR = {
  edit: 'pencil-simple',
  fill: 'textbox',
  sign: 'signature',
  organize: 'files',
  compress: 'arrows-in-line-vertical',
  convert: 'file-doc',
  'to-images': 'file-image',
  'to-text': 'file-txt',
  crop: 'crop',
  'to-pdf': 'file-pdf',
  scan: 'scan',
  images: 'images',
  back: 'arrow-left',
  forward: 'arrow-right',
  rotate: 'arrow-clockwise',
  up: 'arrow-up',
  down: 'arrow-down',
  left: 'caret-left',
  right: 'caret-right',
  calendar: 'calendar-blank',
  camera: 'camera',
  check: 'check',
  close: 'x',
  copy: 'copy',
  download: 'download-simple',
  eye: 'eye',
  file: 'file',
  globe: 'globe',
  image: 'image',
  info: 'info',
  lock: 'lock',
  menu: 'list',
  minus: 'minus',
  plus: 'plus',
  redo: 'arrow-u-up-right',
  theme: 'circle-half',
  trash: 'trash',
  type: 'text-t',
  undo: 'arrow-u-up-left',
  warn: 'warning',
  error: 'warning-circle',
};

const root = new URL('../', import.meta.url);

function outline(file: string): { size: number; path: string } {
  const svg = readFileSync(new URL(`node_modules/${file}`, root), 'utf8');
  const size = /viewBox="0 0 (\d+) \1"/.exec(svg)?.[1];
  const paths = [...svg.matchAll(/<path [^>]*?\bd="([^"]+)"/g)];
  if (!size || paths.length !== 1 || /<(rect|circle|line|poly)/.test(svg)) throw new Error(`${file}: unexpected shape`);
  return { size: Number(size), path: paths[0]?.[1] ?? '' };
}

const icons = Object.entries(PHOSPHOR).map(([name, file]) => {
  const { size, path } = outline(`@phosphor-icons/core/assets/regular/${file}.svg`);
  if (size !== 256) throw new Error(`${file}: unexpected size`);
  return `  ${JSON.stringify(name)}: ${JSON.stringify(path)},`;
});
const github = outline('@primer/octicons/build/svg/mark-github-24.svg');
if (github.size !== 24) throw new Error('mark-github: unexpected size');

writeFileSync(
  new URL('src/components/ui/icon-paths.ts', root),
  `// Written by \`pnpm icons\`. Phosphor Icons and GitHub Octicons, both under the MIT licence.
/** Drawn in a 256 by 256 square. */
export const PATHS = {
${icons.join('\n')}
} as const;

/** The official mark, in a 24 by 24 square. */
export const GITHUB = ${JSON.stringify(github.path)};
`,
);
