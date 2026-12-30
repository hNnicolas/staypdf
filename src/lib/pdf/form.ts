import {
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFOptionList,
  PDFRadioGroup,
  PDFString,
  PDFTextField,
  StandardFonts,
  type PDFField,
  type PDFFont,
  type PDFWidgetAnnotation,
} from '@cantoo/pdf-lib';
import { load } from './document';
import type { Answers, FormBox, FormField } from './jobs';

const HIDDEN = 2;
/** Text without a set size, or with a computed one, would grow to fill a large box. */
const LONG_TEXT_SIZE = 11;
const LARGEST_TEXT = 24;
const text = (value: unknown) =>
  value instanceof PDFString || value instanceof PDFHexString ? value.decodeText().trim() : '';

/** The words written for people when the author gave some, or else the tidied technical name. */
function labelOf(field: PDFField): string {
  const { dict } = field.acroField;
  const parent = dict.lookup(PDFName.of('Parent'));
  const widget = field.acroField.getWidgets()[0]?.dict;
  for (const place of [dict, widget, parent]) {
    const words = place instanceof PDFDict ? text(place.lookup(PDFName.of('TU'))) : '';
    if (words) return words;
  }
  const last = field.getName().split('.').at(-1) ?? '';
  return (
    last
      .replace(/\[\d+\]$/, '')
      .replace(/_+/g, ' ')
      .trim() || field.getName()
  );
}

function onValues(field: PDFCheckBox | PDFRadioGroup): string[] {
  return field.acroField.getWidgets().map((widget) => widget.getOnValue()?.decodeText() ?? '');
}

function describe(field: PDFField): Pick<FormField, 'kind' | 'value' | 'options' | 'maxLength'> | null {
  const plain = (all: string[]) => all.map((value) => ({ value, label: value }));
  if (field instanceof PDFTextField) {
    const kind = field.isMultiline() ? 'long' : 'text';
    return { kind, value: [field.getText() ?? ''], options: [], maxLength: field.getMaxLength() };
  }
  if (field instanceof PDFDropdown)
    return { kind: 'one', value: field.getSelected(), options: plain(field.getOptions()) };
  if (field instanceof PDFOptionList) {
    const kind = field.isMultiselect() ? 'some' : 'one';
    return { kind, value: field.getSelected(), options: plain(field.getOptions()) };
  }
  if (field instanceof PDFRadioGroup) {
    const values = field.getOptions();
    const chosen = field.getSelected();
    return { kind: 'radio', value: chosen === undefined ? [] : [chosen], options: plain(values) };
  }
  if (field instanceof PDFCheckBox) {
    const values = [...new Set(onValues(field))];
    // Boxes that share a name but not a value exclude each other, like round ones.
    if (values.length > 1) {
      const chosen = field.acroField.getValue().decodeText();
      return { kind: 'radio', value: values.includes(chosen) ? [chosen] : [], options: plain(values) };
    }
    return { kind: 'check', value: field.isChecked() ? ['on'] : [], options: [] };
  }
  return null;
}

function optionOf(field: PDFField, index: number): string | undefined {
  if (field instanceof PDFRadioGroup) return field.getOptions()[index];
  return field instanceof PDFCheckBox ? onValues(field)[index] : undefined;
}

/** The fields a person can fill in, in the order of the pages. */
export async function readForm(bytes: Uint8Array): Promise<FormField[]> {
  const doc = await load(bytes);
  if (!doc.catalog.has(PDFName.of('AcroForm'))) return [];
  const places = new Map<PDFDict, { page: number; order: number; id: string }>();
  doc.getPages().forEach((page, number) => {
    const annotations = page.node.Annots();
    for (let i = 0; i < (annotations?.size() ?? 0); i++) {
      const dict = annotations?.lookup(i);
      const ref = annotations?.get(i);
      if (!(dict instanceof PDFDict)) continue;
      const id = ref && 'objectNumber' in ref ? `${ref.objectNumber}R` : '';
      places.set(dict, { page: number, order: i, id });
    }
  });

  const fields = doc
    .getForm()
    .getFields()
    .flatMap((field) => {
      try {
        const described = field.isReadOnly() ? null : describe(field);
        if (!described) return [];
        const found = field.acroField.getWidgets().flatMap((widget: PDFWidgetAnnotation, i) => {
          const place = places.get(widget.dict);
          const { x, y, width, height } = widget.getRectangle();
          if (!place || (widget.getFlags() & HIDDEN) !== 0 || width <= 0 || height <= 0) return [];
          const box: FormBox = { page: place.page, id: place.id, rect: [x, y, x + width, y + height] };
          return [{ order: place.order, box: { ...box, option: optionOf(field, i) } }];
        });
        const [first] = found;
        if (!first) return [];
        const boxes = found.map(({ box }) => box);
        const known = { name: field.getName(), label: labelOf(field), required: field.isRequired() };
        return [{ order: first.order, field: { ...known, ...described, boxes } satisfies FormField }];
      } catch {
        // One unusual field must not block the others.
        return [];
      }
    });
  const start = (field: FormField) => field.boxes[0]?.page ?? 0;
  return fields.sort((a, b) => start(a.field) - start(b.field) || a.order - b.order).map(({ field }) => field);
}

function choose(field: PDFCheckBox | PDFRadioGroup, value: string | undefined) {
  if (field instanceof PDFRadioGroup) {
    if (value === undefined) field.clear();
    else field.select(value);
    return;
  }
  const off = PDFName.of('Off');
  field.acroField.dict.set(PDFName.of('V'), value === undefined ? off : PDFName.of(value));
  for (const widget of field.acroField.getWidgets()) {
    const on = widget.getOnValue();
    widget.setAppearanceState(on && on.decodeText() === value ? on : off);
  }
}

/** Gives a font that has the letters of a text. */
export type FontLoader = (text: string) => Promise<Uint8Array>;

export async function fillForm(
  bytes: Uint8Array,
  answers: Answers,
  loadFont: FontLoader,
): Promise<{ bytes: Uint8Array; missing: boolean }> {
  const doc = await load(bytes);
  const form = doc.getForm();
  const standard = await doc.embedFont(StandardFonts.Helvetica);
  const simple = new Set(standard.getCharacterSet());
  const embedded = new Map<Uint8Array, PDFFont>();
  let missing = false;

  const lacks = (letters: Set<number>, value: string) =>
    [...value].some((letter) => !/\s/.test(letter) && !letters.has(letter.codePointAt(0) ?? 0));
  async function fontFor(value: string): Promise<PDFFont> {
    if (!lacks(simple, value)) return standard;
    const data = await loadFont(value);
    let font = embedded.get(data);
    if (!font) {
      const { default: fontkit } = await import('@cantoo/fontkit');
      doc.registerFontkit(fontkit);
      font = await doc.embedFont(data, { subset: true });
      embedded.set(data, font);
    }
    missing ||= lacks(new Set(font.getCharacterSet()), value);
    return font;
  }

  for (const [name, value] of Object.entries(answers)) {
    const field = form.getField(name);
    const [first = ''] = value;
    if (field instanceof PDFTextField) {
      field.setText(first);
      const size = Number(/([\d.]+)\s+Tf/.exec(field.acroField.getDefaultAppearance() ?? '')?.[1] ?? 0);
      if (field.isMultiline() && (size === 0 || size > LARGEST_TEXT)) field.setFontSize(LONG_TEXT_SIZE);
      const font = await fontFor(first);
      const [box] = field.acroField.getWidgets();
      // The Asian fonts are taller than the one the size was chosen for.
      const room = (box?.getRectangle().height ?? 0) * 0.6;
      if (font !== standard && !field.isMultiline() && (size === 0 || size > room)) field.setFontSize(room);
      field.updateAppearances(font);
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      if (value.length > 0 && first !== '') field.select(value);
      else field.clear();
      field.updateAppearances(await fontFor(value.join('')));
    } else if (field instanceof PDFRadioGroup) {
      choose(field, value[0]);
      if (field.needsAppearancesUpdate()) field.updateAppearances();
    } else if (field instanceof PDFCheckBox) {
      if (new Set(onValues(field)).size > 1) choose(field, value[0]);
      else if (value.length > 0) field.check();
      else field.uncheck();
      if (field.needsAppearancesUpdate()) field.updateAppearances();
    }
  }
  return { bytes: await saveForm(doc), missing };
}

// The other fields keep the look their author gave them.
const saveForm = (doc: PDFDocument) => doc.save({ useObjectStreams: true, updateFieldAppearances: false });
