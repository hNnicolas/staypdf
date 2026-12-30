import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { JobError } from '../pdf/jobs';
import { sheetFromCsv, textDocument } from './plain';

export type OfficeFormat = 'docx' | 'xlsx' | 'pptx';
export type FontFamily = 'arial' | 'calibri' | 'cambria' | 'courier' | 'times' | 'japanese' | 'korean' | 'chinese';

export interface OfficeSource {
  bytes: Uint8Array;
  format: OfficeFormat;
  fonts: FontFamily[];
  /** Some letters belong to a script we have no font for. */
  missing: boolean;
}

const MAIN_PARTS: Record<OfficeFormat, RegExp> = {
  docx: /wordprocessingml\.(document|template)\.main|ms-word\.\w+\.macroEnabledMain/,
  xlsx: /spreadsheetml\.(sheet|template)\.main|ms-excel\.\w+\.macroEnabled\.main/,
  pptx: /presentationml\.(presentation|slideshow|template)\.main|ms-powerpoint\.\w+\.macroEnabled\.main/,
};
/** Office files before 2007, and those with a password. */
const OLD_OFFICE = [0xd0, 0xcf, 0x11, 0xe0];
const NO_FONT =
  /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}\p{Script=Inherited}\p{Co}\p{Cn}]/u;

export function fontsFor(text: string, names: string, format: OfficeFormat): FontFamily[] {
  const fonts: FontFamily[] = ['arial'];
  // Without a named font, Word writes in Times.
  if (format === 'docx' || /times|georgia|garamond|serif|roman/i.test(names)) fonts.push('times');
  if (/calibri|carlito|aptos/i.test(names)) fonts.push('calibri');
  if (/cambria|caladea/i.test(names)) fonts.push('cambria');
  if (/courier|consolas|mono/i.test(names)) fonts.push('courier');
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) fonts.push('japanese');
  else if (/\p{Script=Han}/u.test(text)) fonts.push('chinese');
  if (/\p{Script=Hangul}/u.test(text)) fonts.push('korean');
  return fonts;
}

const missesFont = (text: string) => NO_FONT.test(text) || /\p{Emoji_Presentation}/u.test(text);

/** The engine takes `w:val="0"`, which LibreOffice writes everywhere, for right-to-left text. */
export function dropFalseDirection(xml: string): string {
  return xml.replace(/<w:(bidi|rtl)\s+w:val="(0|false|off)"\s*\/>/g, '');
}

function openArchive(bytes: Uint8Array): OfficeSource {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: ({ name }) => /\.(xml|rels)$/.test(name) });
  } catch {
    throw new JobError('unreadable');
  }
  const types = files['[Content_Types].xml'];
  const found = types && Object.entries(MAIN_PARTS).find(([, main]) => main.test(strFromU8(types)));
  if (!found) throw new JobError('unreadable');
  const format = found[0] as OfficeFormat;

  let text = '';
  let names = '';
  const changed: Zippable = {};
  for (const [name, content] of Object.entries(files)) {
    if (!/^(word|xl|ppt)\/.*\.xml$/.test(name)) continue;
    const xml = strFromU8(content);
    text += xml.replace(/<[^>]*>/g, ' ');
    names += (xml.match(/<(w:rFonts|a:latin|name|rFont) [^>]*>/g) ?? []).join('');
    if (format !== 'docx') continue;
    const fixed = dropFalseDirection(xml);
    if (fixed !== xml) changed[name] = strToU8(fixed);
  }
  const source = Object.keys(changed).length > 0 ? zipSync({ ...unzipSync(bytes), ...changed }, { level: 1 }) : bytes;
  return { bytes: source, format, fonts: fontsFor(text, names, format), missing: missesFont(text) };
}

export function decode(bytes: Uint8Array): string {
  try {
    const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
    return new TextDecoder(utf16 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Reads what the file is from its content: names and types are often wrong. */
export function openOffice(bytes: Uint8Array, name: string): OfficeSource {
  if (OLD_OFFICE.every((byte, i) => bytes[i] === byte)) throw new JobError('old_office');
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return openArchive(bytes);
  if (!/\.(txt|csv|tsv)$/i.test(name) || bytes.length === 0) throw new JobError('unreadable');
  const text = decode(bytes);
  if (text.includes('\0')) throw new JobError('unreadable');
  const format = /\.txt$/i.test(name) ? 'docx' : 'xlsx';
  const made = format === 'docx' ? textDocument(text) : sheetFromCsv(text);
  return { bytes: made, format, fonts: fontsFor(text, 'Courier New', format), missing: missesFont(text) };
}
