import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseCsv, sheetFromCsv, textDocument } from '../../src/lib/office/plain';
import { dropFalseDirection, fontsFor, openOffice } from '../../src/lib/office/source';
import { letter, slides } from '../fixtures/office';

const bytes = (text: string) => new TextEncoder().encode(text);
const part = (file: Uint8Array, name: string) => strFromU8(unzipSync(file)[name] ?? new Uint8Array());

describe('opening a document', () => {
  it('reads the format from the content, not from the name', () => {
    expect(openOffice(new Uint8Array(letter(['Hello'])), 'wrong.xlsx').format).toBe('docx');
    expect(openOffice(new Uint8Array(slides(['Hello'])), 'slides').format).toBe('pptx');
    expect(openOffice(bytes('a;b'), 'list.CSV').format).toBe('xlsx');
    expect(openOffice(bytes('Hello'), 'note.txt').format).toBe('docx');
  });

  it('tells old or locked files from unreadable ones', () => {
    const old = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]);
    expect(() => openOffice(old, 'old.doc')).toThrow('old_office');
    expect(() => openOffice(bytes('PK broken'), 'a.docx')).toThrow('unreadable');
    expect(() => openOffice(bytes('%PDF-1.7'), 'a.pdf')).toThrow('unreadable');
    expect(() => openOffice(new Uint8Array(), 'empty.txt')).toThrow('unreadable');
    expect(() => openOffice(new Uint8Array([1, 0, 0, 2]), 'program.txt')).toThrow('unreadable');
  });

  it('removes only the marks that say "not right-to-left"', () => {
    const kept = '<w:bidi/><w:rtl w:val="1"/>';
    expect(dropFalseDirection(`<w:bidi w:val="0"/>${kept}<w:rtl w:val="false" />`)).toBe(kept);
    const { bytes: fixed } = openOffice(new Uint8Array(letter(['Hello'])), 'a.docx');
    expect(part(fixed, 'word/document.xml')).toContain('Hello');
    expect(part(fixed, 'word/document.xml')).not.toContain('w:bidi');
  });

  it('loads only the fonts the document needs', () => {
    expect(fontsFor('Hello', 'typeface="Calibri"', 'pptx')).toEqual(['arial', 'calibri']);
    expect(fontsFor('こんにちは世界', '', 'xlsx')).toEqual(['arial', 'japanese']);
    expect(fontsFor('你好', '', 'xlsx')).toEqual(['arial', 'chinese']);
    expect(fontsFor('안녕하세요', '', 'xlsx')).toEqual(['arial', 'korean']);
  });

  it('warns about letters without a font', () => {
    const missing = (text: string) => openOffice(bytes(text), 'a.txt').missing;
    expect(missing('Été, Straße, Привет, 你好, €, “quotes” — 1½')).toBe(false);
    expect(missing('สวัสดี')).toBe(true);
    expect(missing('Bravo 🎉')).toBe(true);
  });

  it('reads old Windows text', () => {
    const { bytes: made } = openOffice(new Uint8Array([0x63, 0x61, 0x66, 0xe9]), 'a.txt');
    expect(part(made, 'word/document.xml')).toContain('café');
  });
});

describe('text and CSV', () => {
  it('finds the separator and respects quotes', () => {
    expect(parseCsv('a;b\n1,5;"x;""y"""\n')).toEqual([
      ['a', 'b'],
      ['1,5', 'x;"y"'],
    ]);
    expect(parseCsv('\ufeffa,b\r\n"two\nlines",')).toEqual([
      ['a', 'b'],
      ['two\nlines', ''],
    ]);
    expect(parseCsv('a\tb')).toEqual([['a', 'b']]);
  });

  it('keeps values as written and escapes them', () => {
    const sheet = sheetFromCsv('code,name\n007,<A & B>');
    expect(part(sheet, 'xl/sharedStrings.xml')).toContain('>007<');
    expect(part(sheet, 'xl/sharedStrings.xml')).toContain('&lt;A &amp; B&gt;');
    expect(part(sheetFromCsv(Array(30).fill('x').join(',')), 'xl/worksheets/sheet1.xml')).toContain('r="AD1"');
  });

  it('drops the characters XML refuses', () => {
    expect(part(textDocument('a\u0001b\tc'), 'word/document.xml')).toMatch(/>ab<.*<w:tab\/>.*>c</);
  });
});
