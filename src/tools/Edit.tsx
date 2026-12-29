import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { PagePager } from '../components/PagePager';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { SingleFileTool } from '../components/Tool';
import { Engine, EngineError } from '../engine/client';
import type { EditLine, EditView, LineEdit, SaveReport } from '../engine/types';
import { rewriteWithoutOrphans } from '../lib/clean';
import { outputName } from '../lib/download';
import { decrypt } from '../lib/pdf';

type Texts = Record<string, string>;
const keyOf = (page: number, line: number) => `${page}:${line}`;

type Phase =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready' }
  | { kind: 'saving' }
  | { kind: 'confirm'; report: SaveReport; pdf: Uint8Array }
  | { kind: 'done'; file: PdfFile; clean: boolean };

export default function Edit() {
  const { t } = useApp();
  return (
    <SingleFileTool id="edit" lead={t('edit.lead')}>
      {(file, reset) => <Editor key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

function Editor({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const engine = useRef<Engine | null>(null);
  const [view, setView] = useState<EditView | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState<Texts[]>([{}]);
  const [at, setAt] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [fonts, setFonts] = useState<Record<number, string>>({});
  const texts = useMemo(() => history[at] ?? {}, [history, at]);
  const wasEncrypted = file.password !== undefined;

  useEffect(() => {
    const instance = new Engine();
    engine.current = instance;
    let alive = true;
    void (async () => {
      try {
        const bytes = file.password ? await decrypt(file.bytes, file.password) : file.bytes;
        const opened = await instance.open(bytes);
        if (!alive) return;
        setView(opened);
        setPhase({ kind: 'ready' });
        const loaded: Record<number, string> = {};
        for (let i = 0; i < opened.fonts.length; i++) {
          const data = await instance.font(i);
          if (!data || !alive) continue;
          const family = `spdf-${i}`;
          try {
            const face = new FontFace(family, data as BufferSource);
            document.fonts.add(await face.load());
            loaded[i] = family;
          } catch {
            // The browser refuses this rebuilt font: the live preview image still shows the real one.
          }
        }
        if (alive) setFonts(loaded);
      } catch (error) {
        if (!alive) return;
        const code = error instanceof EngineError ? error.code : 'corrupt';
        setPhase({
          kind: 'error',
          message:
            code === 'corrupt' || code === 'unsupported' || code === 'load_failed'
              ? t('edit.engineError')
              : t('error.generic'),
        });
      }
    })();
    return () => {
      alive = false;
      instance.terminate();
    };
  }, [file, t]);

  const edits: LineEdit[] = useMemo(() => {
    if (!view) return [];
    return Object.entries(texts).flatMap(([key, text]) => {
      const [p, l] = key.split(':').map(Number) as [number, number];
      const original = view.pages[p]?.lines[l]?.text;
      return original !== undefined && original !== text ? [{ page_index: p, line_id: l, text }] : [];
    });
  }, [texts, view]);

  const lastKey = useRef<string | null>(null);
  function setText(page: number, line: number, text: string) {
    const key = keyOf(page, line);
    // Consecutive typing in one line is one undo step.
    const group = lastKey.current === key && at > 0 && at === history.length - 1;
    const base = history.slice(0, group ? at : at + 1);
    setHistory([...base, { ...texts, [key]: text }]);
    setAt(base.length);
    lastKey.current = key;
  }

  function step(to: number) {
    lastKey.current = null;
    setAt(to);
  }

  async function save(force = false) {
    const current = engine.current;
    if (!current) return;
    setPhase({ kind: 'saving' });
    try {
      const { report, pdf } = await current.save(edits);
      if (!force && report.lines.length > 0) {
        setPhase({ kind: 'confirm', report, pdf });
        return;
      }
      await finish(pdf, report);
    } catch {
      setPhase({ kind: 'error', message: t('error.generic') });
    }
  }

  async function finish(pdf: Uint8Array, report: SaveReport) {
    setPhase({ kind: 'saving' });
    const bytes = await rewriteWithoutOrphans(pdf);
    setPhase({
      kind: 'done',
      clean: !report.lines.some((l) => l.covered),
      file: { name: outputName(file.name, 'edited'), bytes },
    });
  }

  if (phase.kind === 'done') {
    return (
      <Result
        tool="edit"
        file={phase.file}
        onReset={reset}
        notes={
          <>
            {phase.clean && <Notice tone="ok">{t('edit.cleanDone')}</Notice>}
            {wasEncrypted && <Notice tone="warn">{t('edit.encryptedCopy')}</Notice>}
          </>
        }
      />
    );
  }
  if (phase.kind === 'error') return <Notice tone="error">{phase.message}</Notice>;
  if (phase.kind === 'loading' || !view) return <Progress label={t('edit.loading')} />;

  if (phase.kind === 'confirm') {
    const covered = phase.report.lines.filter((l) => l.covered).length;
    const chars = [...new Set(phase.report.lines.flatMap((l) => [...l.substituted]))].join(' ');
    return (
      <section className="panel" aria-labelledby="warn-title">
        <h2 id="warn-title" tabIndex={-1} ref={(el) => el?.focus()}>
          {t('edit.warnTitle')}
        </h2>
        {chars && <Notice tone="warn">{t('edit.warnFont', { chars })}</Notice>}
        {covered > 0 && <Notice tone="warn">{t('edit.warnCovered', { count: covered })}</Notice>}
        <div className="actions">
          <button type="button" className="button" onClick={() => setPhase({ kind: 'ready' })}>
            {t('edit.back')}
          </button>
          <button type="button" className="button button-primary" onClick={() => void finish(phase.pdf, phase.report)}>
            {t('edit.saveAnyway')}
          </button>
        </div>
      </section>
    );
  }

  const hasText = view.pages.some((p) => p.lines.length > 0);
  if (!hasText) return <Notice tone="info">{t('edit.noTextAll')}</Notice>;

  return (
    <div className="workspace workspace-edit">
      <div className="toolbar" role="toolbar" aria-label={t('tool.edit.name')}>
        <button type="button" className="button button-quiet" disabled={at === 0} onClick={() => step(at - 1)}>
          <Icon name="undo" size={20} />
          {t('edit.undo')}
        </button>
        <button
          type="button"
          className="button button-quiet"
          disabled={at >= history.length - 1}
          onClick={() => step(at + 1)}
        >
          <Icon name="redo" size={20} />
          {t('edit.redo')}
        </button>
        <span className="toolbar-status" role="status">
          {edits.length === 0
            ? t('edit.noChanges')
            : edits.length === 1
              ? t('edit.change')
              : t('edit.changes', { count: edits.length })}
        </span>
        <button
          type="button"
          className="button button-primary"
          disabled={edits.length === 0 || phase.kind === 'saving'}
          onClick={() => void save()}
        >
          {phase.kind === 'saving' ? t('edit.saving') : t('edit.save')}
        </button>
      </div>
      {wasEncrypted && <Notice tone="warn">{t('edit.encryptedCopy')}</Notice>}
      <PagePager
        page={page}
        total={view.pages.length}
        onPage={(p) => {
          setActive(null);
          setPage(p);
        }}
      />
      {engine.current && (
        <EditablePage
          engine={engine.current}
          view={view}
          page={page}
          texts={texts}
          edits={edits}
          fonts={fonts}
          active={active}
          onActive={(line) => {
            lastKey.current = null;
            setActive(line);
          }}
          onText={(line, text) => setText(page, line, text)}
        />
      )}
    </div>
  );
}

function EditablePage({
  engine,
  view,
  page,
  texts,
  edits,
  fonts,
  active,
  onActive,
  onText,
}: {
  engine: Engine;
  view: EditView;
  page: number;
  texts: Texts;
  edits: LineEdit[];
  fonts: Record<number, string>;
  active: number | null;
  onActive: (line: number | null) => void;
  onText: (line: number, text: string) => void;
}) {
  const { t } = useApp();
  const inputId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [src, setSrc] = useState('');
  const info = view.pages[page];
  const pageEdits = useMemo(() => edits.filter((e) => e.page_index === page), [edits, page]);
  const editsKey = JSON.stringify(pageEdits);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!info || width === 0) return;
    let alive = true;
    let url = '';
    const dpi = Math.min(220, Math.max(72, (width / info.width_pt) * 72 * Math.min(devicePixelRatio || 1, 2)));
    const timer = setTimeout(() => {
      engine.preview(page, JSON.parse(editsKey) as LineEdit[], dpi).then(
        (png) => {
          if (!alive) return;
          url = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }));
          setSrc((old) => {
            if (old) URL.revokeObjectURL(old);
            return url;
          });
        },
        () => {
          // A failed preview keeps the previous image; saving reports real problems.
        },
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [engine, page, editsKey, width, info]);

  if (!info) return null;
  const scale = width / info.width_pt;
  const lines = [...info.lines].sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);

  return (
    <div className="edit-layout">
      <div className="page page-edit" ref={box} style={{ aspectRatio: `${info.width_pt} / ${info.height_pt}` }}>
        {src ? (
          <img src={src} alt={t('edit.preview', { page: page + 1 })} draggable={false} />
        ) : (
          <div className="page-loading" />
        )}
        {width > 0 && (
          // Pointer shortcut only: the list of lines next to the page is the accessible control.
          <div className="overlay" aria-hidden="true">
            {lines.map((line) => (
              <div
                key={line.id}
                className={[
                  'line',
                  texts[keyOf(page, line.id)] !== undefined && texts[keyOf(page, line.id)] !== line.text
                    ? 'line-changed'
                    : '',
                  active === line.id ? 'line-active' : '',
                ].join(' ')}
                style={{
                  left: line.bbox.x0 * scale,
                  top: line.bbox.y0 * scale,
                  width: (line.bbox.x1 - line.bbox.x0) * scale,
                  height: (line.bbox.y1 - line.bbox.y0) * scale,
                }}
                onClick={() => onActive(line.id)}
              />
            ))}
          </div>
        )}
      </div>
      <section className="lines panel" aria-labelledby={`${inputId}-heading`}>
        <h2 id={`${inputId}-heading`}>{t('edit.listHeading')}</h2>
        {lines.length === 0 ? (
          <p>{t('edit.noText')}</p>
        ) : (
          <ol className="line-list">
            {lines.map((line) => (
              <LineRow
                key={line.id}
                line={line}
                page={page}
                text={texts[keyOf(page, line.id)] ?? line.text}
                font={fonts[line.run_fonts[0] ?? -1]}
                active={active === line.id}
                inputId={`${inputId}-${line.id}`}
                onOpen={() => onActive(line.id)}
                onClose={() => onActive(null)}
                onText={(text) => onText(line.id, text)}
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function LineRow({
  line,
  page,
  text,
  font,
  active,
  inputId,
  onOpen,
  onClose,
  onText,
}: {
  line: EditLine;
  page: number;
  text: string;
  font: string | undefined;
  active: boolean;
  inputId: string;
  onOpen: () => void;
  onClose: () => void;
  onText: (text: string) => void;
}) {
  const { t } = useApp();
  const button = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLLIElement>(null);
  const wasActive = useRef(false);
  const run = line.runs[0];
  const changed = text !== line.text;
  const label = t('edit.lineLabel', { n: line.id + 1, page: page + 1 });
  const overflow = useMemo(() => {
    if (!changed) return false;
    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) return false;
    canvas.font = `${line.font_size_pt}px ${font ?? 'sans-serif'}`;
    const ratio = canvas.measureText(text).width / Math.max(1, canvas.measureText(line.text).width);
    return ratio > 1.04 && line.align !== 'Right';
  }, [changed, font, line, text]);

  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    else if (wasActive.current) button.current?.focus();
    wasActive.current = active;
  }, [active]);

  const look = {
    fontFamily: font ? `${font}, var(--font)` : undefined,
    fontWeight: run?.bold ? 700 : undefined,
    fontStyle: run?.italic ? 'italic' : undefined,
  };
  return (
    <li ref={row} className={changed ? 'line-row line-row-changed' : 'line-row'}>
      {active ? (
        <>
          <label htmlFor={inputId} className="line-row-label">
            {`${t('edit.editing')} – ${label}`}
          </label>
          <input
            id={inputId}
            autoFocus
            type="text"
            value={text}
            spellCheck
            style={look}
            aria-describedby={overflow ? `${inputId}-overflow` : undefined}
            onChange={(e) => onText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            onBlur={onClose}
          />
          {overflow && (
            <p id={`${inputId}-overflow`} className="line-overflow" role="status">
              {t('edit.overflow')}
            </p>
          )}
        </>
      ) : (
        <button
          ref={button}
          type="button"
          className="line-button"
          style={look}
          aria-label={`${label}: ${text}`}
          onClick={onOpen}
        >
          {text}
        </button>
      )}
    </li>
  );
}
