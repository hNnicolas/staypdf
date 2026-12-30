import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useRef, useState } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { PageCanvas } from '../../components/ui/PageCanvas';
import { Pager } from '../../components/ui/Pager';
import { Progress } from '../../components/ui/Progress';
import { usePdfView } from '../../components/ui/usePdfView';
import type { Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { PICTURE_TYPES, type OutputFile, type PictureFormat } from '../../lib/images/formats';
import { runJob } from '../../lib/pdf/jobs';
import { pageToPicture } from '../../lib/pdf/render';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { FormatChoice } from './FormatChoice';

const FORMATS = ['jpg', 'png', 'webp'] as const;
/** Dots per inch. */
const SIZES = { screen: 150, print: 300 } as const;
type Size = keyof typeof SIZES;

export default function ToImages({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const view = usePdfView(file.bytes);
  const [page, setPage] = useState(0);
  const [everyPage, setEveryPage] = useState(true);
  const [format, setFormat] = useState<PictureFormat>('jpg');
  const [size, setSize] = useState<Size>('screen');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<(OutputFile & { type: string; reduced: boolean }) | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function start(doc: PDFDocumentProxy) {
    abort.current = new AbortController();
    const { signal } = abort.current;
    const targets = everyPage ? Array.from({ length: doc.numPages }, (_, i) => i + 1) : [page + 1];
    setError(null);
    setProgress({ done: 0, total: targets.length });
    try {
      const files: OutputFile[] = [];
      let reduced = false;
      // Same length for every number, so that the files sort in the order of the pages.
      const digits = String(doc.numPages).length;
      for (const number of targets) {
        const picture = await pageToPicture(await doc.getPage(number), SIZES[size], format);
        if (signal.aborted) return;
        const suffix = doc.numPages > 1 ? `page-${String(number).padStart(digits, '0')}` : '';
        files.push({ name: outputName(file.name, suffix, format), bytes: picture.bytes });
        reduced ||= picture.reduced;
        setProgress({ done: files.length, total: targets.length });
      }
      const [first] = files;
      if (files.length === 1 && first) {
        setResult({ ...first, type: PICTURE_TYPES[format], reduced });
      } else {
        const bytes = await runJob('zip', { files }, { signal });
        setResult({ name: outputName(file.name, 'images', 'zip'), bytes, type: 'application/zip', reduced });
      }
    } catch (problem) {
      if (!signal.aborted) setError(errorKey(problem) ?? null);
    } finally {
      setProgress(null);
    }
  }

  if (result) {
    return (
      <Result
        name={result.name}
        bytes={result.bytes}
        type={result.type}
        downloadLabel={t(result.type === 'application/zip' ? 'images.downloadZip' : 'images.download')}
        next={file}
        nextLabel={t('convert.next')}
        notes={result.reduced && <Notice tone="warn">{t('images.reduced')}</Notice>}
        onBack={() => setResult(null)}
      />
    );
  }

  return (
    <>
      <ToolHead title={t('tool.to-images.name')} file={file} />
      {view.status === 'loading' && <Progress />}
      {view.status === 'error' && <Notice tone="error">{t('file.unreadable')}</Notice>}
      {view.status === 'ready' &&
        (progress ? (
          <Progress label={t('images.working')} {...progress} onCancel={() => abort.current?.abort()} />
        ) : (
          <div className="workspace">
            <section className="workspace-page" aria-label={t('page.preview')}>
              <Pager page={page} total={view.doc.numPages} onPage={setPage} />
              <PageCanvas doc={view.doc} index={page} label={t('page.image', { page: page + 1 })} />
            </section>
            <form
              className="workspace-side stack"
              onSubmit={(event) => {
                event.preventDefault();
                void start(view.doc);
              }}
            >
              {file.pages > 1 && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={everyPage}
                    onChange={(event) => setEveryPage(event.currentTarget.checked)}
                  />
                  {t('images.everyPage')}
                </label>
              )}
              <FormatChoice formats={FORMATS} value={format} onChange={setFormat} />
              <fieldset className="choices">
                <legend>{t('images.size')}</legend>
                {(Object.keys(SIZES) as Size[]).map((value) => (
                  <label key={value} className="choice">
                    <input type="radio" name="size" checked={size === value} onChange={() => setSize(value)} />
                    <span>
                      <strong>{t(`images.${value}`)}</strong>
                      <span className="muted">{t(`images.${value}Help`)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {error && <Notice tone="error">{t(error)}</Notice>}
              <button type="submit" className="button button-main button-big">
                <Icon name="to-images" />
                {t('images.start')}
              </button>
            </form>
          </div>
        ))}
    </>
  );
}
