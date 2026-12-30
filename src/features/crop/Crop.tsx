import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useId, useState } from 'react';
import { useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { MovableBox } from '../../components/ui/MovableBox';
import { Notice } from '../../components/ui/Notice';
import { PageCanvas } from '../../components/ui/PageCanvas';
import { Pager } from '../../components/ui/Pager';
import { Progress } from '../../components/ui/Progress';
import { usePdfView } from '../../components/ui/usePdfView';
import type { Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { toRect, type Box } from '../../lib/pdf/geometry';
import { runJob, type CropRect } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { boxFromMargins, marginsFromBox, MIN_SIZE, NO_MARGINS, SIDES, type Margins, type Side } from './margins';

const MM = 72 / 25.4;
const CORNERS = ['nw', 'ne', 'se', 'sw'] as const;

export default function Crop({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const id = useId();
  const view = usePdfView(file.bytes);
  const [page, setPage] = useState(0);
  const [everyPage, setEveryPage] = useState(true);
  const [margins, setMargins] = useState<Margins>(NO_MARGINS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const cropped = SIDES.some((side) => margins[side] > 0.5);
  useUnsaved(cropped && !result);

  async function save(doc: PDFDocumentProxy) {
    setBusy(true);
    setError(null);
    try {
      const rects: CropRect[] = [];
      const targets = everyPage ? Array.from({ length: doc.numPages }, (_, i) => i) : [page];
      for (const index of targets) {
        const viewport = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
        const box = boxFromMargins(margins, viewport, index);
        rects.push(toRect(box, (x, y) => viewport.convertToPdfPoint(x, y) as [number, number]));
      }
      setResult(await runJob('crop', { bytes: file.bytes, rects }));
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const name = outputName(file.name, t('crop.suffix'));
    return (
      <Result
        name={name}
        bytes={result}
        downloadLabel={t('crop.download')}
        next={{ ...file, name, bytes: result }}
        notes={<Notice tone="warn">{t('crop.hidden')}</Notice>}
        onBack={() => setResult(null)}
      />
    );
  }

  return (
    <>
      <ToolHead title={t('crop.title')} file={file} />
      <div className="workspace workspace-page-first">
        <section className="workspace-page" aria-label={t('page.preview')}>
          {view.status === 'loading' && <Progress />}
          {view.status === 'error' && <Notice tone="error">{t('file.unreadable')}</Notice>}
          {view.status === 'ready' && (
            <>
              <Pager page={page} total={view.doc.numPages} onPage={setPage} />
              <PageCanvas doc={view.doc} index={page} label={t('page.image', { page: page + 1 })}>
                {(g) => (
                  <div className="overlay">
                    <MovableBox
                      box={boxFromMargins(margins, g, page)}
                      geometry={g}
                      className="box-crop"
                      handles={CORNERS}
                      label={t('crop.area')}
                      describedBy={`${id}-help`}
                      minSize={MIN_SIZE}
                      onChange={(box: Box) => setMargins(marginsFromBox(box, g))}
                    />
                  </div>
                )}
              </PageCanvas>
              {error && <Notice tone="error">{t(error)}</Notice>}
              {busy ? (
                <Progress label={t('crop.saving')} />
              ) : (
                <button
                  type="button"
                  className="button button-main button-big"
                  disabled={!cropped}
                  onClick={() => void save(view.doc)}
                >
                  <Icon name="crop" />
                  {t('crop.create')}
                </button>
              )}
            </>
          )}
        </section>
        <section className="workspace-side stack" aria-label={t('crop.settings')}>
          <p id={`${id}-help`}>{t('crop.help')}</p>
          <fieldset>
            <legend>{t('crop.margins')}</legend>
            <div className="margins">
              {SIDES.map((side: Side) => (
                <div key={side} className="field">
                  <label htmlFor={`${id}-${side}`}>{t(`crop.${side}`)}</label>
                  <input
                    id={`${id}-${side}`}
                    className="input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={Math.round(margins[side] / MM)}
                    onChange={(event) => {
                      const value = Math.max(0, event.currentTarget.valueAsNumber || 0) * MM;
                      setMargins((old) => ({ ...old, [side]: value }));
                    }}
                  />
                </div>
              ))}
            </div>
          </fieldset>
          {file.pages > 1 && (
            <label className="check">
              <input
                type="checkbox"
                checked={everyPage}
                onChange={(event) => setEveryPage(event.currentTarget.checked)}
              />
              {t('crop.everyPage')}
            </label>
          )}
          <button type="button" className="button" disabled={!cropped} onClick={() => setMargins(NO_MARGINS)}>
            <Icon name="undo" />
            {t('crop.reset')}
          </button>
          <Notice>{t('crop.hidden')}</Notice>
        </section>
      </div>
    </>
  );
}
