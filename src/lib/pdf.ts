import { PDFDocument, PDFName, PDFSignature } from '@cantoo/pdf-lib';

export class PasswordError extends Error {
  constructor(readonly wrong: boolean) {
    super(wrong ? 'wrong_password' : 'needs_password');
    this.name = 'PasswordError';
  }
}

export class UnreadableError extends Error {
  constructor(cause?: unknown) {
    super('unreadable', { cause });
    this.name = 'UnreadableError';
  }
}

export function isPdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  return head.includes('%PDF-');
}

/** Opens a PDF for writing. An encrypted file needs its password; it is never bypassed. */
export async function openPdf(bytes: Uint8Array, password?: string): Promise<PDFDocument> {
  if (!isPdf(bytes)) throw new UnreadableError();
  let probe: PDFDocument;
  try {
    probe = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true, updateMetadata: false });
  } catch (error) {
    throw new UnreadableError(error);
  }
  if (!probe.isEncrypted) return probe;
  if (!password) throw new PasswordError(false);
  try {
    return await PDFDocument.load(bytes.slice(), { password, updateMetadata: false });
  } catch {
    // pdf-lib reports a bad password and a broken encryption dictionary alike.
    throw new PasswordError(true);
  }
}

export async function isEncrypted(bytes: Uint8Array): Promise<boolean> {
  try {
    const doc = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true, updateMetadata: false });
    return doc.isEncrypted;
  } catch {
    // Unreadable files are reported by openPdf; here they are simply not encrypted.
    return false;
  }
}

/** A decrypted copy, for tools that cannot work on encrypted files. */
export async function decrypt(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const doc = await openPdf(bytes, password);
  return doc.save({ useObjectStreams: true });
}

export interface Losses {
  outline: boolean;
  form: boolean;
  signature: boolean;
}

/** What rebuilding the document page by page would drop, to say so before doing it. */
export async function inspectLosses(bytes: Uint8Array, password?: string): Promise<Losses> {
  const doc = await openPdf(bytes, password);
  const outline = doc.catalog.has(PDFName.of('Outlines'));
  const fields = doc.getForm().getFields();
  const signature = fields.some((f) => f instanceof PDFSignature);
  return { outline, form: fields.length > 0, signature };
}
