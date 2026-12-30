import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useId, useState } from 'react';
import { useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { PageCanvas, type PageGeometry } from '../../components/ui/PageCanvas';
import { Pager } from '../../components/ui/Pager';
import { Progress } from '../../components/ui/Progress';
import { usePdfView } from '../../components/ui/usePdfView';
import type { Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { runJob, type Answers, type FormBox, type FormField } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { FieldInput } from './FieldInput';

/** Shows the answers on the page before they are written in the file. */
function preview(doc: PDFDocumentProxy, field: FormField, value: string[]) {
  for (const { id, option } of field.boxes) {
    if (!id) continue;
    const shown =
      field.kind === 'check'
        ? value.length > 0
        : field.kind === 'radio'
          ? value[0] === option
          : field.kind === 'some'
            ? value
            : (value[0] ?? '');
    doc.annotationStorage.setValue(id, { value: shown });
  }
}

function boxStyle(box: FormBox, { viewport, scale }: PageGeometry) {
  const [left, bottom, right, top] = box.rect;
  const [x1, y1] = viewport.convertToViewportPoint(left, bottom) as [number, number];
  const [x2, y2] = viewport.convertToViewportPoint(right, top) as [number, number];
  return {
    left: Math.min(x1, x2) * scale,
    top: Math.min(y1, y2) * scale,
    width: Math.abs(x2 - x1) * scale,
    height: Math.abs(y2 - y1) * scale,
  };
}

export default function Fill({ file }: { file: PdfFile }) {
  const { t, go } = useApp();
  const id = useId();
  const view = usePdfView(file.bytes);
  const [fields, setFields] = useState<FormField[] | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [page, setPage] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [active, setActive] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<{ bytes: Uint8Array; missing: boolean } | null>(null);
  const changed = Object.keys(answers).length > 0;
  useUnsaved(changed && !result);

  useEffect(() => {
    const abort = new AbortController();
    runJob('readForm', { bytes: file.bytes }, { signal: abort.signal }).then(
      (found) => {
        setFields(found);
        setPage(found[0]?.boxes[0]?.page ?? 0);
      },
      (problem) => setError(errorKey(problem) ?? null),
    );
    return () => abort.abort();
  }, [file]);

  // The page is drawn again once the person stops typing.
  useEffect(() => {
    if (view.status !== 'ready' || !fields || !changed) return;
    const timer = setTimeout(() => {
      for (const field of fields) {
        const value = answers[field.name];
        if (value) preview(view.doc, field, value);
      }
      setDrawn((n) => n + 1);
    }, 350);
    return () => clearTimeout(timer);
  }, [answers, changed, fields, view]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      setResult(await runJob('fillForm', { bytes: file.bytes, answers }));
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const name = outputName(file.name, t('fill.suffix'));
    return (
      <Result
        name={name}
        bytes={result.bytes}
        downloadLabel={t('fill.download')}
        next={{ ...file, name, bytes: result.bytes }}
        notes={
          <>
            {result.missing && <Notice tone="warn">{t('office.missing')}</Notice>}
            <Notice>{t('fill.after')}</Notice>
          </>
        }
        onBack={() => setResult(null)}
      />
    );
  }

  const number = new Map(fields?.map((field, i) => [field.name, i + 1]));
  const here = fields?.filter((field) => field.boxes.some((box) => box.page === page)) ?? [];
  const inputId = (field: FormField, option = '') =>
    `${id}-${number.get(field.name)}-${field.options.findIndex((o) => o.value === option)}`;

  return (
    <>
      <ToolHead title={t('fill.title')} file={file} />
      {error && <Notice tone="error">{t(error)}</Notice>}
      {view.status === 'error' && <Notice tone="error">{t('file.unreadable')}</Notice>}
      {!error && view.status !== 'error' && (!fields || view.status === 'loading') && <Progress />}
      {fields?.length === 0 && (
        <div className="stack">
          <Notice tone="warn" live>
            {t('fill.none')}
          </Notice>
          <button type="button" className="button button-main" onClick={() => go('sign', file)}>
            <Icon name="sign" />
            {t('fill.sign')}
          </button>
        </div>
      )}
      {view.status === 'ready' && fields && fields.length > 0 && (
        <div className="workspace">
          <section className="workspace-page" aria-label={t('page.preview')}>
            <Pager page={page} total={view.doc.numPages} onPage={setPage} />
            <PageCanvas doc={view.doc} index={page} version={drawn} label={t('page.image', { page: page + 1 })}>
              {(geometry) => (
                // Every field is also in the list: these boxes are a shortcut for the mouse.
                <div className="overlay" aria-hidden="true">
                  {here.flatMap((field) =>
                    field.boxes
                      .filter((box) => box.page === page)
                      .map((box, i) => {
                        const target = inputId(field, field.kind === 'radio' ? box.option : '');
                        return (
                          <div
                            key={`${field.name}-${i}`}
                            className={`field-box${active === target ? ' field-box-active' : ''}`}
                            style={boxStyle(box, geometry)}
                            onClick={() => {
                              const input = document.getElementById(target);
                              input?.focus();
                              if (field.kind === 'check' || field.kind === 'radio') input?.click();
                            }}
                          />
                        );
                      }),
                  )}
                </div>
              )}
            </PageCanvas>
          </section>
          <form
            className="workspace-side stack"
            aria-label={t('fill.fields')}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <p>{t('fill.help')}</p>
            {here.length === 0 && <p className="muted">{t('fill.emptyPage')}</p>}
            {here.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                number={number.get(field.name) ?? 0}
                value={answers[field.name] ?? field.value}
                idFor={(option) => inputId(field, option)}
                onActive={setActive}
                onChange={(value) => setAnswers((all) => ({ ...all, [field.name]: value }))}
              />
            ))}
            {busy ? (
              <Progress label={t('fill.saving')} />
            ) : (
              <button type="submit" className="button button-main button-big" disabled={!changed}>
                <Icon name="fill" />
                {t('fill.create')}
              </button>
            )}
          </form>
        </div>
      )}
    </>
  );
}
