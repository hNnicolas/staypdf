import { useMemo, useRef, useState } from 'react';
import { useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Pager } from '../../components/ui/Pager';
import { Progress } from '../../components/ui/Progress';
import type { Key } from '../../i18n';
import { outputName } from '../../lib/files';
import type { EditLine, SaveReport } from '../../lib/pdf/engine-types';
import { runJob } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { EditPage, type Draft } from './EditPage';
import { keyOf, readingOrder, toEdits, type Texts } from './lines';
import { useEditor, type OpenEditor } from './useEditor';

export default function Edit({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const editor = useEditor(file.bytes);
  if (editor && 'view' in editor && editor.view.pages.some((page) => page.lines.length > 0)) {
    return <Editor file={file} editor={editor} />;
  }
  return (
    <>
      <ToolHead title={t('edit.title')} file={file} />
      {!editor && <Progress label={t('edit.loading')} />}
      {editor && 'error' in editor && <Notice tone="error">{t(editor.error)}</Notice>}
      {editor && 'view' in editor && <Notice tone="warn">{t('edit.scan')}</Notice>}
    </>
  );
}

type Phase =
  | { kind: 'ready' }
  | { kind: 'saving' }
  | { kind: 'confirm'; report: SaveReport; pdf: Uint8Array }
  | { kind: 'done'; bytes: Uint8Array; clean: boolean };

const ZOOMS = [1, 1.5, 2, 3];

function Editor({ file, editor }: { file: PdfFile; editor: OpenEditor }) {
  const { t } = useApp();
  const { view, engine } = editor;
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const [error, setError] = useState<Key | null>(null);
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState<Texts[]>([{}]);
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [original, setOriginal] = useState(false);
  const [zoom, setZoom] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const texts = useMemo(() => history[at] ?? {}, [history, at]);
  const lines = useMemo(() => readingOrder(view.pages[page]?.lines ?? []), [view, page]);
  const edits = useMemo(() => toEdits(view, texts), [view, texts]);
  const shown = useMemo(() => {
    const all = draft ? { ...texts, [keyOf(page, draft.line.id)]: draft.text } : texts;
    return toEdits(view, all).filter((edit) => edit.page_index === page);
  }, [view, texts, draft, page]);
  useUnsaved((edits.length > 0 || draft !== null) && phase.kind !== 'done');

  const textOf = (line: EditLine) => texts[keyOf(page, line.id)] ?? line.text;

  /** One validated line is one undo step. */
  function validated(): Texts {
    if (!draft || draft.text === textOf(draft.line)) return texts;
    const next = { ...texts, [keyOf(page, draft.line.id)]: draft.text };
    setHistory([...history.slice(0, at + 1), next]);
    setAt(at + 1);
    return next;
  }

  function open(line: EditLine) {
    if (draft?.line.id === line.id) return;
    validated();
    setOriginal(false);
    setDraft({ line, text: textOf(line) });
  }

  function close() {
    const id = draft?.line.id;
    setDraft(null);
    list.current?.querySelector<HTMLElement>(`[data-line="${id}"]`)?.focus({ preventScroll: true });
  }

  function show(next: number) {
    validated();
    setDraft(null);
    setPage(next);
  }

  function step(to: number) {
    setDraft(null);
    setAt(to);
  }

  async function finish(pdf: Uint8Array, report: SaveReport) {
    setPhase({ kind: 'saving' });
    try {
      const bytes = await runJob('rotate', { bytes: pdf, rotations: editor.rotations });
      setPhase({ kind: 'done', bytes, clean: !report.lines.some((line) => line.covered) });
    } catch (problem) {
      setError(errorKey(problem) ?? null);
      setPhase({ kind: 'ready' });
    }
  }

  async function save() {
    const wanted = toEdits(view, validated());
    setDraft(null);
    if (wanted.length === 0) return;
    setError(null);
    setPhase({ kind: 'saving' });
    try {
      const { report, pdf } = await engine.save(wanted);
      if (report.lines.length > 0) setPhase({ kind: 'confirm', report, pdf });
      else await finish(pdf, report);
    } catch (problem) {
      setError(errorKey(problem) ?? null);
      setPhase({ kind: 'ready' });
    }
  }

  if (phase.kind === 'done') {
    const name = outputName(file.name, t('edit.suffix'));
    return (
      <Result
        name={name}
        bytes={phase.bytes}
        downloadLabel={t('edit.download')}
        next={{ ...file, name, bytes: phase.bytes }}
        notes={phase.clean && <Notice tone="ok">{t('edit.removed')}</Notice>}
        onBack={() => setPhase({ kind: 'ready' })}
      />
    );
  }

  if (phase.kind === 'confirm') {
    const covered = phase.report.lines.filter((line) => line.covered).length;
    const characters = [...new Set(phase.report.lines.flatMap((line) => [...line.substituted]))].join(' ');
    const back = () => setPhase({ kind: 'ready' });
    return (
      <div key="confirm">
        <ToolHead title={t('edit.checkTitle')} file={file} onBack={back} />
        <div className="stack">
          {characters && <Notice tone="warn">{t('edit.otherFont', { characters })}</Notice>}
          {covered > 0 && <Notice tone="warn">{t.plural('edit.covered', covered)}</Notice>}
          <div className="row">
            <button type="button" className="button button-main" onClick={() => void finish(phase.pdf, phase.report)}>
              {t('edit.continue')}
            </button>
            <button type="button" className="button" onClick={back}>
              {t('edit.change')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const saving = phase.kind === 'saving';
  return (
    <>
      <ToolHead title={t('edit.title')} file={file}>
        <p>{t('edit.help')}</p>
      </ToolHead>
      <div className="toolbar" role="group" aria-label={t('edit.tools')}>
        <button type="button" className="button button-quiet" disabled={at === 0} onClick={() => step(at - 1)}>
          <Icon name="undo" />
          {t('edit.undo')}
        </button>
        <button
          type="button"
          className="button button-quiet"
          disabled={at >= history.length - 1}
          onClick={() => step(at + 1)}
        >
          <Icon name="redo" />
          {t('edit.redo')}
        </button>
        <button
          type="button"
          className="button button-quiet"
          aria-pressed={original}
          disabled={edits.length === 0}
          onClick={() => {
            validated();
            setDraft(null);
            setOriginal(!original);
          }}
        >
          <Icon name="eye" />
          {t('edit.original')}
        </button>
        <span className="row zoom">
          <button
            type="button"
            className="button button-quiet icon-button"
            aria-label={t('edit.zoomOut')}
            disabled={zoom === 0}
            onClick={() => setZoom(zoom - 1)}
          >
            <Icon name="minus" />
          </button>
          <button
            type="button"
            className="button button-quiet icon-button"
            aria-label={t('edit.zoomIn')}
            disabled={zoom === ZOOMS.length - 1}
            onClick={() => setZoom(zoom + 1)}
          >
            <Icon name="plus" />
          </button>
        </span>
        <span role="status">{edits.length > 0 ? t.plural('edit.count', edits.length) : t('edit.none')}</span>
        <button
          type="button"
          className="button button-main"
          disabled={saving || (edits.length === 0 && !draft)}
          onClick={() => void save()}
        >
          <Icon name="check" />
          {t('edit.save')}
        </button>
      </div>
      {saving && <Progress label={t('edit.saving')} />}
      {error && <Notice tone="error">{t(error)}</Notice>}
      <div className="workspace workspace-page-first">
        <section className="workspace-page" aria-label={t('page.preview')}>
          <Pager page={page} total={view.pages.length} onPage={show} />
          {original && <Notice live>{t('edit.originalShown')}</Notice>}
          <EditPage
            editor={editor}
            page={page}
            edits={shown}
            original={original}
            zoom={ZOOMS[zoom] ?? 1}
            draft={draft}
            onOpen={open}
            onDraft={(text) => draft && setDraft({ ...draft, text })}
            onValidate={() => {
              validated();
              close();
            }}
            onCancel={close}
          />
        </section>
        <section className="workspace-side stack">
          <h2>{t('edit.lines')}</h2>
          {lines.length === 0 ? (
            <p>{t('edit.noText')}</p>
          ) : (
            <ul className="line-list" ref={list}>
              {lines.map((line) => {
                const changed = textOf(line) !== line.text;
                return (
                  <li key={line.id}>
                    <button type="button" data-line={line.id} data-changed={changed} onClick={() => open(line)}>
                      {textOf(line) || t('edit.empty')}
                      {changed && <span className="muted"> {t('edit.changed')}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
