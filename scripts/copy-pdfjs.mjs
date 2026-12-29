// Copies pdf.js data files (fonts, character maps, decoders) so they are served by us, never a CDN.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const from = `${root}node_modules/pdfjs-dist/`;
const to = `${root}public/pdfjs/`;
rmSync(to, { recursive: true, force: true });
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(from + dir, to + dir, { recursive: true });
}
