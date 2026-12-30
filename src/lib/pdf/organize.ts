import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFPage, PDFRef, degrees } from '@cantoo/pdf-lib';
import { load, removeUnused, write } from './document';
import type { PageChoice } from './jobs';

const name = (text: string) => PDFName.of(text);
/** Page settings that may be written on a parent of the page. */
const INHERITED = ['Resources', 'MediaBox', 'CropBox', 'Rotate'].map(name);

function dicts(doc: PDFDocument): [PDFRef, PDFDict][] {
  return doc.context
    .enumerateIndirectObjects()
    .filter((entry): entry is [PDFRef, PDFDict] => entry[1] instanceof PDFDict);
}

/** Lists whose entries are references, where a dead one can be taken out. */
function dropDeadLinks(doc: PDFDocument) {
  for (const [, dict] of dicts(doc)) {
    for (const key of ['Annots', 'Fields', 'Kids', 'K', 'CO']) {
      const list = dict.lookup(name(key));
      if (!(list instanceof PDFArray)) continue;
      for (let i = list.size() - 1; i >= 0; i--) {
        const entry = list.get(i);
        if (entry instanceof PDFRef && !doc.context.lookup(entry)) list.remove(i);
      }
    }
  }
}

/**
 * Bookmarks, links, form fields and the reading structure all lead to pages. A page only leaves the
 * file for good when none of them keeps it.
 */
function forget(doc: PDFDocument, removed: PDFPage[]) {
  const { context, catalog } = doc;
  const gone = new Set(removed.map((page) => page.ref));
  for (const page of removed) {
    for (const annotation of page.node.Annots()?.asArray() ?? []) {
      if (annotation instanceof PDFRef) context.delete(annotation);
    }
  }
  for (const [ref, dict] of dicts(doc)) {
    const page = dict.get(name('Pg'));
    if (page instanceof PDFRef && gone.has(page)) context.delete(ref);
  }
  gone.forEach((ref) => context.delete(ref));
  // They still name what was on the pages.
  for (const key of ['Outlines', 'PageLabels', 'Threads', 'OpenAction']) catalog.delete(name(key));
  let empty: PDFRef[];
  do {
    dropDeadLinks(doc);
    empty = dicts(doc).flatMap(([ref, dict]) => {
      const parts = dict.lookup(name('Kids'));
      return dict.has(name('T')) && parts instanceof PDFArray && parts.size() === 0 ? [ref] : [];
    });
    // A form field without a box left still holds its answer.
    empty.forEach((ref) => context.delete(ref));
  } while (empty.length > 0);
}

/** Pages of another file, with their form filled in for good and without links to its other pages. */
async function borrow(target: PDFDocument, bytes: Uint8Array, indices: number[]): Promise<PDFPage[]> {
  const source = await load(bytes);
  try {
    if (source.catalog.has(name('AcroForm'))) source.getForm().flatten();
  } catch {
    // Unusual forms keep the look of their fields.
  }
  for (const index of indices) {
    const { node } = source.getPage(index);
    node.delete(name('StructParents'));
    node.delete(name('B'));
    const annotations = node.Annots();
    for (let i = (annotations?.size() ?? 0) - 1; i >= 0; i--) {
      const annotation = annotations?.lookup(i);
      if (!(annotation instanceof PDFDict)) continue;
      const action = annotation.lookup(name('A'));
      const inside = action instanceof PDFDict && action.lookup(name('S')) === name('GoTo');
      if (annotation.has(name('Dest')) || inside) annotations?.remove(i);
      else for (const key of ['P', 'Parent', 'StructParent']) annotation.delete(name(key));
    }
  }
  return target.copyPages(source, indices);
}

/** The chosen pages in order. The first file used stays the base: its form and its title are kept. */
export async function organize(sources: Uint8Array[], choices: PageChoice[]): Promise<Uint8Array> {
  const base = choices[0]?.source;
  const bytes = base === undefined ? undefined : sources[base];
  if (base === undefined || !bytes) throw new Error('no_page');
  const doc = await load(bytes);
  const pages = new Map<string, PDFPage>();
  const at = (source: number, page: number) => `${source}/${page}`;

  const own = doc.getPages();
  for (const { node } of own) {
    for (const key of INHERITED) {
      const value = node.getInheritableAttribute(key);
      if (value) node.set(key, value);
    }
  }
  const kept = new Set(choices.filter(({ source }) => source === base).map(({ page }) => page));
  own.forEach((page, i) => pages.set(at(base, i), page));

  for (const [source, other] of sources.entries()) {
    const indices = choices.filter((choice) => choice.source === source).map(({ page }) => page);
    if (source === base || indices.length === 0) continue;
    const copies = await borrow(doc, other, indices);
    copies.forEach((page, i) => pages.set(at(source, indices[i] ?? 0), page));
  }

  const order = choices.map(({ source, page, turn }) => {
    const chosen = pages.get(at(source, page));
    if (!chosen) throw new Error('no_page');
    if (turn !== 0) chosen.setRotation(degrees((chosen.getRotation().angle + turn) % 360));
    return chosen;
  });
  const removed = own.filter((_, i) => !kept.has(i));
  if (removed.length > 0) forget(doc, removed);
  else doc.catalog.delete(name('PageLabels'));

  const list = doc.context.obj({ Type: 'Pages', Kids: order.map((page) => page.ref), Count: order.length });
  const root = doc.context.register(list);
  for (const page of order) page.node.set(name('Parent'), root);
  doc.catalog.set(name('Pages'), root);
  removeUnused(doc);

  // Read again: the document in memory still remembers the old order.
  const output = await write(doc);
  const count = (await load(output)).catalog.lookup(name('Pages'), PDFDict).lookup(name('Count'), PDFNumber);
  if (count.asNumber() !== choices.length) throw new Error('wrong_pages');
  return output;
}
