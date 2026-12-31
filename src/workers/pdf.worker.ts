/// <reference lib="webworker" />
import { PDFDocument } from '@cantoo/pdf-lib';
import { zipSync } from 'fflate';
import { openIdentity } from '../lib/certificate/identity';
import { createCertificate } from '../lib/certificate/x509';
import { convertPicture } from '../lib/images/picture';
import { fontForText } from '../lib/office/font';
import { officeToPdf } from '../lib/office/convert';
import {
  crop,
  fromImages,
  hasCertifiedSignature,
  hasValidIndex,
  isPdf,
  load,
  rotateAndClean,
  stamp,
  write,
} from '../lib/pdf/document';
import { organize } from '../lib/pdf/organize';
import { fillForm, readForm } from '../lib/pdf/form';
import { shrinkImages } from '../lib/pdf/images';
import { seal } from '../lib/pdf/seal';
import {
  JobError,
  type CertificateInfo,
  type CompressResult,
  type JobErrorCode,
  type JobMap,
  type JobMessage,
  type JobType,
  type OpenedPdf,
} from '../lib/pdf/jobs';
import { findPage, scanPage } from '../lib/scan/scan';
import { LOSSLESS, qpdf } from '../lib/pdf/qpdf';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const progress = (done: number, total: number) =>
  scope.postMessage({ kind: 'progress', done, total } satisfies JobMessage);

async function decrypt(bytes: Uint8Array, password?: string): Promise<Uint8Array> {
  // Many protected files open without a password: the empty one is tried first, as PDF readers do.
  const plain = await qpdf(bytes, [`--password=${password ?? ''}`, '--decrypt']);
  if (!plain) throw new JobError(password === undefined ? 'needs_password' : 'wrong_password');
  return plain;
}

async function open({ bytes, password }: JobMap['open']['input']): Promise<OpenedPdf> {
  if (!isPdf(bytes)) throw new JobError('not_pdf');
  try {
    const wasProtected = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).isEncrypted;
    const readable = wasProtected ? await decrypt(bytes, password) : bytes;
    const doc = await load(readable);
    const pages = doc.getPageCount();
    if (pages === 0) throw new JobError('unreadable');
    // The other tools are stricter than this one: they get a rebuilt copy of a damaged file.
    const sound = hasValidIndex(readable) ? readable : await write(doc);
    return { bytes: sound, pages, signed: hasCertifiedSignature(doc), wasProtected };
  } catch (error) {
    throw error instanceof JobError ? error : new JobError('unreadable');
  }
}

async function compress({ bytes, level }: JobMap['compress']['input']): Promise<CompressResult> {
  const doc = await load(bytes);
  const pages = doc.getPageCount();
  const { replaced, skipped } = await shrinkImages(doc, level, progress);
  // Without a new image, qpdf works on the original so its structure is untouched.
  const input = replaced > 0 ? await doc.save({ useObjectStreams: true }) : bytes;
  const output = (await qpdf(input, LOSSLESS)) ?? input;
  const best = [bytes, input, output].reduce((a, b) => (b.length < a.length ? b : a));
  if ((await load(best)).getPageCount() !== pages) throw new JobError('failed');
  return { bytes: best, skipped };
}

async function sign({ bytes, stamps, signer }: JobMap['sign']['input']): Promise<Uint8Array> {
  if (!signer) return stamp(bytes, stamps);
  const identity =
    'name' in signer
      ? await createCertificate(signer.name, signer.unit)
      : await openIdentity(signer.bytes, signer.password);
  return seal(bytes, stamps, identity);
}

async function readCertificate({ bytes, password }: JobMap['readCertificate']['input']): Promise<CertificateInfo> {
  const { certificate } = await openIdentity(bytes, password);
  const { holderName, issuerName, from, until, selfSigned } = certificate;
  return { holder: holderName, issuer: issuerName, from, until, selfSigned };
}

const jobs: { [T in JobType]: (input: JobMap[T]['input']) => Promise<JobMap[T]['output']> } = {
  open,
  compress,
  sign,
  readCertificate,
  rotate: ({ bytes, rotations }) => rotateAndClean(bytes, rotations),
  crop: ({ bytes, rects }) => crop(bytes, rects),
  organize: ({ sources, pages }) => organize(sources, pages),
  readForm: ({ bytes }) => readForm(bytes),
  fillForm: ({ bytes, answers }) => fillForm(bytes, answers, fontForText),
  findPage: ({ picture }) => findPage(picture),
  straighten: (input) => scanPage(input),
  images: ({ pictures }) => fromImages(pictures),
  picture: convertPicture,
  office: officeToPdf,
  // Pictures are already compressed.
  zip: async ({ files }) => zipSync(Object.fromEntries(files.map(({ name, bytes }) => [name, bytes])), { level: 0 }),
};

scope.onmessage = async ({ data }: MessageEvent<{ type: JobType; input: never }>) => {
  try {
    const value = await jobs[data.type](data.input);
    scope.postMessage({ kind: 'done', value } satisfies JobMessage);
  } catch (error) {
    const code: JobErrorCode = error instanceof JobError ? error.code : 'failed';
    scope.postMessage({ kind: 'error', code } satisfies JobMessage);
  }
};
