import { JobError } from '../pdf/jobs';
import { FONTS } from './fonts';
import { fontsFor } from './source';

export async function fetchFont(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new JobError('load_failed');
  return new Uint8Array(await response.arrayBuffer());
}

const loaded = new Map<string, Promise<Uint8Array>>();

/** One font for a short text: the Asian ones also have the Latin letters. */
export function fontForText(text: string): Promise<Uint8Array> {
  const family = fontsFor(text, '', 'xlsx').at(-1) ?? 'arial';
  const [url = ''] = FONTS[family];
  const font = loaded.get(url) ?? fetchFont(url);
  loaded.set(url, font);
  return font;
}
