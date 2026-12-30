import wasmUrl from '../../engine/office/staypdf_office_bg.wasm?url';
import { load as loadPdf } from '../pdf/document';
import { JobError, type JobMap } from '../pdf/jobs';
import { FONTS } from './fonts';
import { openOffice } from './source';

async function fetchFont(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new JobError('load_failed');
  return new Uint8Array(await response.arrayBuffer());
}

export async function officeToPdf({ bytes, name }: JobMap['office']['input']): Promise<JobMap['office']['output']> {
  const source = openOffice(bytes, name);
  const load = async () => {
    const { default: init, to_pdf } = await import('../../engine/office/staypdf_office.js');
    await init({ module_or_path: wasmUrl });
    return to_pdf;
  };
  const [toPdf, ...fonts] = await Promise.all([
    load(),
    ...source.fonts.flatMap((family) => FONTS[family].map(fetchFont)),
  ]).catch(() => {
    throw new JobError('load_failed');
  });
  try {
    const pdf = toPdf(source.bytes, source.format, fonts);
    return { bytes: pdf, pages: (await loadPdf(pdf)).getPageCount(), missing: source.missing };
  } catch {
    throw new JobError('unreadable');
  }
}
