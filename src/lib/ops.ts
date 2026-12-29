import { PDFDocument, degrees } from '@cantoo/pdf-lib';
import { openPdf } from './pdf';

export interface Source {
  bytes: Uint8Array;
  password?: string;
}

/** Joins documents in order into a new one. */
export async function merge(sources: Source[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const source of sources) {
    const doc = await openPdf(source.bytes, source.password);
    const pages = await out.copyPages(doc, doc.getPageIndices());
    for (const page of pages) out.addPage(page);
  }
  return out.save({ useObjectStreams: true });
}

export interface PagePlan {
  /** Index in the source document. */
  index: number;
  /** Extra clockwise rotation, a multiple of 90. */
  rotate: number;
}

/** Builds a new document with the pages in `plan` order; pages left out are gone from the file. */
export async function organize(source: Source, plan: PagePlan[]): Promise<Uint8Array> {
  if (plan.length === 0) throw new Error('no_pages');
  const doc = await openPdf(source.bytes, source.password);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(
    doc,
    plan.map((p) => p.index),
  );
  pages.forEach((page, i) => {
    const turn = plan[i]?.rotate ?? 0;
    if (turn) page.setRotation(degrees((page.getRotation().angle + turn + 360) % 360));
    out.addPage(page);
  });
  return out.save({ useObjectStreams: true });
}

/** Encrypts with AES-256. The same password opens it; nobody can open it without. */
export async function protect(source: Source, password: string): Promise<Uint8Array> {
  if (password.length === 0) throw new Error('empty_password');
  const doc = await openPdf(source.bytes, source.password);
  doc.encrypt({
    userPassword: password,
    ownerPassword: password,
    algorithm: 'AES-256',
    permissions: {
      printing: 'highResolution',
      modifying: true,
      copying: true,
      annotating: true,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: true,
    },
  });
  return doc.save({ useObjectStreams: true });
}

/** Removes a protection whose password the person gave. */
export async function unlock(source: Source): Promise<Uint8Array> {
  const doc = await openPdf(source.bytes, source.password);
  return doc.save({ useObjectStreams: true });
}

export async function pageCount(source: Source): Promise<number> {
  const doc = await openPdf(source.bytes, source.password);
  return doc.getPageCount();
}
