import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { signDetached } from '../certificate/cms';
import { join } from '../certificate/der';
import type { Identity } from '../certificate/identity';
import { draw } from './document';
import type { Stamp } from './jobs';

const WIDE = 9_999_999_999;
const latin1 = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

/** Files made since PDF 1.5 often have a compressed index: an update must keep the same kind. */
function hasStreamIndex(bytes: Uint8Array): boolean {
  const offset = /startxref\s+(\d+)(?![\s\S]*startxref)/.exec(latin1(bytes.subarray(-2048)))?.[1];
  const start = Number(offset ?? 0);
  return !/^\s*xref/.test(latin1(bytes.subarray(start, start + 20)));
}

function fieldsOf(doc: PDFDocument): PDFArray {
  const { context, catalog } = doc;
  let form = catalog.lookup(PDFName.of('AcroForm'));
  if (!(form instanceof PDFDict)) {
    form = context.obj({ Fields: [] });
    catalog.set(PDFName.of('AcroForm'), context.register(form));
  }
  const dict = form as PDFDict;
  // Signatures exist, and the file must only be added to.
  dict.set(PDFName.of('SigFlags'), PDFNumber.of(3));
  let fields = dict.lookup(PDFName.of('Fields'));
  if (!(fields instanceof PDFArray)) {
    fields = context.obj([]);
    dict.set(PDFName.of('Fields'), fields);
  }
  return fields as PDFArray;
}

function freeName(doc: PDFDocument, fields: PDFArray): string {
  const taken = new Set(
    fields.asArray().map((ref) => {
      const field = doc.context.lookup(ref);
      const name = field instanceof PDFDict ? field.lookup(PDFName.of('T')) : undefined;
      return name instanceof PDFString || name instanceof PDFHexString ? name.decodeText() : '';
    }),
  );
  let number = 1;
  while (taken.has(`Signature${number}`)) number++;
  return `Signature${number}`;
}

/** Draws the pictures, then signs the whole file. It is only added to, so earlier signatures stay valid. */
export async function seal(
  bytes: Uint8Array,
  stamps: Stamp[],
  identity: Identity,
  now = new Date(),
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false, forIncrementalUpdate: true });
  await draw(doc, stamps);
  const { context } = doc;
  const page = doc.getPage(stamps[0]?.page ?? 0);

  // Room for the signature: its certificates, plus its own fields.
  const room = 4096 + identity.chain.reduce((total, { der }) => total + der.length, 0);
  const blank = '0'.repeat(room * 2);
  const value = context.obj({
    Type: 'Sig',
    Filter: 'Adobe.PPKLite',
    SubFilter: 'ETSI.CAdES.detached',
    Name: PDFHexString.fromText(identity.certificate.holderName),
    M: PDFString.fromDate(now),
    ByteRange: [0, WIDE, WIDE, WIDE],
    Contents: PDFHexString.of(blank),
  });

  const fields = fieldsOf(doc);
  const field = context.register(
    context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      FT: 'Sig',
      T: PDFString.of(freeName(doc, fields)),
      V: context.register(value),
      P: page.ref,
      Rect: [0, 0, 0, 0],
      // Printed and locked.
      F: 132,
    } as Record<string, PDFObject | string | number | number[]>),
  );
  fields.push(field);
  page.node.addAnnot(field);

  const added = await doc.saveIncremental(context.snapshot!, { useObjectStreams: hasStreamIndex(bytes) });
  const file = join(bytes, added);
  const text = latin1(added);
  const start = bytes.length + text.indexOf(`<${blank}>`);
  const end = start + blank.length + 2;
  const rangeText = /\/ByteRange \[[^\]]*9999999999[^\]]*\]/.exec(text);
  if (start < bytes.length || !rangeText) throw new Error('Signature not found in the file');
  const range = `/ByteRange [ 0 ${start} ${end} ${file.length - end} ]`.padEnd(rangeText[0].length);
  file.set(new TextEncoder().encode(range), bytes.length + rangeText.index);

  const signature = await signDetached(join(file.subarray(0, start), file.subarray(end)), identity);
  if (signature.length > room) throw new Error('Signature too large');
  const hex = Array.from(signature, (byte) => byte.toString(16).padStart(2, '0')).join('');
  file.set(new TextEncoder().encode(hex), start + 1);
  return file;
}
