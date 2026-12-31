import type { OutputFile, PictureFormat } from '../images/formats';
import type { Corners } from '../scan/geometry';
import type { Placement } from './geometry';

export type CompressLevel = 'best' | 'balanced' | 'small';

export interface OpenedPdf {
  bytes: Uint8Array;
  pages: number;
  /** Contains a certified signature that any change will break. */
  signed: boolean;
  /** The original was encrypted; `bytes` is a decrypted copy. */
  wasProtected: boolean;
}

export interface CompressResult {
  bytes: Uint8Array;
  /** Images kept as they were because their format is not handled. */
  skipped: number;
}

export interface Stamp extends Placement {
  png: Uint8Array;
}

/** What signs the file: the person's certificate, or one made on the spot. */
export type Signer = { bytes: Uint8Array; password: string } | { name: string; unit: string };

export interface CertificateInfo {
  holder: string;
  issuer: string;
  from: Date;
  until: Date;
  selfSigned: boolean;
}

/** A rectangle in the page's own coordinates. */
export interface CropRect {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A page of one of the files, both counted from 0. */
export interface PageChoice {
  source: number;
  page: number;
  /** Degrees added to the page, clockwise. */
  turn: number;
}

export interface FormBox {
  page: number;
  /** How pdf.js names the box, to show an answer on the page. */
  id: string;
  /** Corners, in the page's own coordinates. */
  rect: [number, number, number, number];
  /** The answer this box stands for. */
  option?: string;
}

export interface FormField {
  name: string;
  label: string;
  /** `one` and `some`: how many answers of a list can be chosen. */
  kind: 'text' | 'long' | 'check' | 'radio' | 'one' | 'some';
  value: string[];
  options: { value: string; label: string }[];
  required: boolean;
  maxLength?: number;
  boxes: FormBox[];
}

/** New values by field name. A checked box is `['on']`. */
export type Answers = Record<string, string[]>;

/** `document` whitens the paper, `photo` keeps the picture as it is. */
export type ScanLook = 'document' | 'photo';

export interface FoundPage {
  /** The photo, in a format the page can show. */
  picture: Blob;
  corners: Corners;
  look: ScanLook;
}

export interface ScannedPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

export interface ConvertedPicture {
  bytes: Uint8Array;
  /** The device could not handle its full size. */
  reduced: boolean;
}

export interface ConvertedDocument {
  bytes: Uint8Array;
  pages: number;
  /** Some letters have no font here. */
  missing: boolean;
}

/** Absolute `/Rotate` value per page index. */
export type Rotations = Record<number, number>;

export interface JobMap {
  open: { input: { bytes: Uint8Array; password?: string }; output: OpenedPdf };
  /** With a `signer`, the file also gets a digital signature. */
  sign: { input: { bytes: Uint8Array; stamps: Stamp[]; signer?: Signer }; output: Uint8Array };
  readCertificate: { input: { bytes: Uint8Array; password: string }; output: CertificateInfo };
  rotate: { input: { bytes: Uint8Array; rotations: Rotations }; output: Uint8Array };
  crop: { input: { bytes: Uint8Array; rects: CropRect[] }; output: Uint8Array };
  organize: { input: { sources: Uint8Array[]; pages: PageChoice[] }; output: Uint8Array };
  readForm: { input: { bytes: Uint8Array }; output: FormField[] };
  fillForm: { input: { bytes: Uint8Array; answers: Answers }; output: { bytes: Uint8Array; missing: boolean } };
  findPage: { input: { picture: Blob }; output: FoundPage };
  straighten: { input: { picture: Blob; corners: Corners; look: ScanLook }; output: ScannedPage };
  images: { input: { pictures: Uint8Array[] }; output: Uint8Array };
  /** `pdf` gives the picture to put in a PDF. */
  picture: { input: { picture: Blob; format: PictureFormat | 'pdf' }; output: ConvertedPicture };
  office: { input: { bytes: Uint8Array; name: string }; output: ConvertedDocument };
  zip: { input: { files: OutputFile[] }; output: Uint8Array };
  compress: { input: { bytes: Uint8Array; level: CompressLevel }; output: CompressResult };
}
export type JobType = keyof JobMap;

export type JobErrorCode =
  | 'not_pdf'
  | 'old_office'
  | 'unreadable'
  | 'needs_password'
  | 'wrong_password'
  | 'not_certificate'
  | 'no_key'
  | 'too_slow'
  | 'cancelled'
  | 'load_failed'
  | 'failed';

export class JobError extends Error {
  constructor(readonly code: JobErrorCode) {
    super(code);
    this.name = 'JobError';
  }
}

export type JobMessage =
  | { kind: 'progress'; done: number; total: number }
  | { kind: 'done'; value: unknown }
  | { kind: 'error'; code: JobErrorCode };

interface Options {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  timeoutMs?: number;
}

/**
 * Runs one job in its own worker, then ends the worker: its memory is freed, and cancelling or
 * timing out really stops the work.
 */
export function runJob<T extends JobType>(
  type: T,
  input: JobMap[T]['input'],
  { signal, onProgress, timeoutMs = 180_000 }: Options = {},
): Promise<JobMap[T]['output']> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new JobError('cancelled'));
      return;
    }
    const worker = new Worker(new URL('../../workers/pdf.worker.ts', import.meta.url), { type: 'module' });
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
      settle();
    };
    const fail = (code: JobErrorCode) => finish(() => reject(new JobError(code)));
    const onAbort = () => fail('cancelled');
    const timer = setTimeout(() => fail('too_slow'), timeoutMs);
    signal?.addEventListener('abort', onAbort);
    worker.onerror = () => fail('load_failed');
    worker.onmessage = ({ data }: MessageEvent<JobMessage>) => {
      if (data.kind === 'progress') onProgress?.(data.done, data.total);
      else if (data.kind === 'error') fail(data.code);
      else finish(() => resolve(data.value as JobMap[T]['output']));
    };
    worker.postMessage({ type, input });
  });
}
