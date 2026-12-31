import type { Key } from '../../i18n';
import { EngineError } from '../../lib/pdf/engine';
import { JobError } from '../../lib/pdf/jobs';

/** What happened and what to do next, never a technical code. Undefined: the person cancelled. */
export function errorKey(error: unknown): Key | undefined {
  const code = error instanceof JobError || error instanceof EngineError ? error.code : 'failed';
  if (code === 'cancelled') return undefined;
  if (code === 'too_slow') return 'error.slow';
  if (code === 'load_failed') return 'error.load';
  if (code === 'wrong_password') return 'password.wrong';
  if (code === 'not_certificate') return 'certificate.unreadable';
  if (code === 'no_key') return 'certificate.noKey';
  if (code === 'not_pdf') return 'file.notPdf';
  if (code === 'unreadable' || code === 'corrupt' || code === 'unsupported') return 'file.unreadable';
  return 'error.generic';
}
