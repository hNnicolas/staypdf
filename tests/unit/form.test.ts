import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { fillForm, readForm } from '../../src/lib/pdf/form';
import { fixture, pdftotext } from './helpers';

const root = createRequire(import.meta.url);
const arimo = readFileSync(root.resolve('@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf'));
const loadFont = () => Promise.resolve(new Uint8Array(arimo));
const form = fixture('membership.pdf');

describe('forms', () => {
  it('lists the fields a person can fill in, in order', async () => {
    const fields = await readForm(form);
    expect(fields.map(({ label, kind }) => [label, kind])).toEqual([
      ['Your full name', 'text'],
      ['home city', 'text'],
      ['newsletter', 'check'],
      ['card', 'radio'],
      ['country', 'one'],
      ['comments', 'long'],
    ]);
    expect(fields[0]).toMatchObject({ required: true, value: [''] });
    expect(fields[1]).toMatchObject({ maxLength: 20, value: ['Lyon'] });
    expect(fields[3]?.boxes.map((box) => box.option)).toEqual(['standard', 'reduced']);
    expect(fields[5]?.boxes[0]?.page).toBe(1);
    expect(await readForm(fixture('accents.pdf'))).toEqual([]);
  });

  it('writes every kind of answer, and they can be read again', async () => {
    const answers = {
      'person.full_name': ['Zoé'],
      'person.home_city': [''],
      newsletter: ['on'],
      card: ['reduced'],
      country: ['Japan'],
      comments: ['First line\nSecond line'],
    };
    const { bytes, missing } = await fillForm(form, answers, loadFont);
    expect(missing).toBe(false);
    const again = Object.fromEntries((await readForm(bytes)).map(({ name, value }) => [name, value]));
    expect(again).toEqual(answers);
    const text = pdftotext(bytes);
    for (const part of ['Zoé', 'Japan', 'First line\nSecond line', 'REF-1']) expect(text).toContain(part);
    expect(text).not.toContain('Lyon');
  });

  it('brings a font for other alphabets, and tells when a letter has none', async () => {
    const russian = await fillForm(form, { 'person.full_name': ['Дмитрий'] }, loadFont);
    expect(russian.missing).toBe(false);
    expect(pdftotext(russian.bytes)).toContain('Дмитрий');
    expect((await fillForm(form, { 'person.full_name': ['สวัสดี'] }, loadFont)).missing).toBe(true);
  });

  it('clears choices', async () => {
    const chosen = await fillForm(form, { card: ['standard'], newsletter: ['on'] }, loadFont);
    const { bytes } = await fillForm(chosen.bytes, { card: [], newsletter: [], country: [''] }, loadFont);
    const values = (await readForm(bytes)).map(({ value }) => value);
    expect(values.slice(2, 5)).toEqual([[], [], []]);
  });
});
