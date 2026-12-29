// Copies pdf.js data files (fonts, character maps, decoders) so they are served by us, never a CDN.
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const from = `${root}node_modules/pdfjs-dist/`;
const { version } = JSON.parse(readFileSync(`${from}package.json`, 'utf8'));
rmSync(`${root}public/pdfjs/`, { recursive: true, force: true });
// Skipped: PDF JavaScript (never enabled here) and decoders for browsers without WebAssembly.
const unused = /quickjs|_nowasm_fallback/;
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  // The version is in the path, so these files can be cached for good.
  cpSync(from + dir, `${root}public/pdfjs/${version}/${dir}`, {
    recursive: true,
    filter: (path) => !unused.test(path),
  });
}
