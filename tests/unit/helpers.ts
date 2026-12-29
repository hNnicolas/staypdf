import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

export function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));
}

function tempFile(bytes: Uint8Array): string {
  const file = join(mkdtempSync(join(tmpdir(), 'staypdf-test-')), 'out.pdf');
  writeFileSync(file, bytes);
  return file;
}

/** Text as pdftotext (Poppler) reads it: a second opinion, independent from our code. */
export function pdftotext(bytes: Uint8Array, password?: string): string {
  const args = password ? ['-upw', password] : [];
  return execFileSync('pdftotext', [...args, tempFile(bytes), '-'], { encoding: 'utf8' });
}

export function pdfinfo(bytes: Uint8Array, password?: string): string {
  const args = password ? ['-upw', password] : [];
  return execFileSync('pdfinfo', [...args, tempFile(bytes)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Every stream of the file, inflated when it is Flate-compressed, as latin1 text. */
export function allStreams(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes).toString('latin1');
  const parts: string[] = [raw];
  const re = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    const start = match.index + match[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    try {
      parts.push(inflateSync(Buffer.from(raw.slice(start, end), 'latin1')).toString('latin1'));
    } catch {
      // Not Flate data (images, raw streams): already searched as raw bytes.
    }
  }
  return parts.join('\n');
}

/** True when `text` appears as a literal string or as hex in any stream. */
export function containsText(bytes: Uint8Array, text: string): boolean {
  const haystack = allStreams(bytes);
  const hex = Buffer.from(text, 'latin1').toString('hex');
  const compact = haystack.replace(/\s+/g, '').toLowerCase();
  return haystack.includes(text) || compact.includes(hex);
}
