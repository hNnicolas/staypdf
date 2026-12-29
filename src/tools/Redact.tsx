import { useId, useRef, useState, type PointerEvent } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Losses } from '../components/Losses';
import { MovableBox } from '../components/MovableBox';
import { Notice } from '../components/Notice';
import { PageCanvas, type PageGeometry } from '../components/PageCanvas';
import { PagePager } from '../components/PagePager';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { errorMessage, SingleFileTool } from '../components/Tool';
import { usePdfView } from '../components/usePdfView';
import { outputName } from '../lib/download';
import type { Box } from '../lib/geometry';
import { redact } from '../lib/redact';

interface Mark extends Box {
  key: number;
}

type State =
  | { kind: 'idle' }
  | { kind: 'running'; done: number; total: number }
  | { kind: 'done'; file: PdfFile }
  | { kind: 'error'; message: string };

export default function Redact() {
  const { t } = useApp();
  return (
    <SingleFileTool id="redact" lead={t('redact.lead')}>
      {(file, reset) => <Redactor key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

function Redactor({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const helpId = useId();
  const view = usePdfView(file);
  const [page, setPage] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const drawing = useRef<{ key: number; x: number; y: number } | null>(null);
  const geometries = useRef(new Map<number, PageGeometry>());
  const nextKey = useRef(1);

  function local(event: PointerEvent<HTMLDivElement>, g: PageGeometry) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(Math.max((event.clientX - rect.left) / g.scale, 0), g.width),
      y: Math.min(Math.max((event.clientY - rect.top) / g.scale, 0), g.height),
    };
  }

  function update(key: number, box: Box) {
    setMarks((all) => all.map((m) => (m.key === key ? { ...m, ...box } : m)));
  }

  async function save() {
    if (marks.length === 0) {
      setState({ kind: 'error', message: t('redact.none') });
      return;
    }
    setState({ kind: 'running', done: 0, total: 0 });
    try {
      const bytes = await redact(file, marks, (done, total) => setState({ kind: 'running', done, total }));
      setState({ kind: 'done', file: { name: outputName(file.name, 'redacted'), bytes } });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done') return <Result tool="redact" file={state.file} onReset={reset} />;
  if (view.status === 'error') return <Notice tone="error">{t('file.unreadable')}</Notice>;
  if (state.kind === 'running') {
    return (
      <Progress
        label={state.total ? t('progress.page', { done: state.done, total: state.total }) : undefined}
        done={state.done}
        total={state.total}
      />
    );
  }

  const onPage = marks.filter((m) => m.page === page);
  return (
    <div className="workspace">
      <aside className="panel side">
        <Notice tone="warn">{t('redact.notice')}</Notice>
        <Losses file={file} />
        <p className="hint" id={helpId}>
          {t('redact.howTo')}
        </p>
        <button
          type="button"
          className="button"
          onClick={() => {
            const g = geometries.current.get(page);
            if (!g) return;
            setMarks((all) => [
              ...all,
              { key: nextKey.current++, page, x: g.width * 0.3, y: g.height * 0.45, width: g.width * 0.4, height: 24 },
            ]);
          }}
        >
          {t('redact.add')}
        </button>
        {marks.length > 0 && (
          <ul className="placed">
            {marks.map((m, i) => (
              <li key={m.key}>
                <span>
                  {t('redact.box', { n: i + 1 })} · {t('organize.page', { n: m.page + 1 })}
                </span>
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => setMarks((all) => all.filter((q) => q.key !== m.key))}
                >
                  {t('redact.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <section className="stage" aria-label={t('edit.preview', { page: page + 1 })}>
        {view.status === 'loading' ? (
          <Progress />
        ) : (
          <>
            <PagePager page={page} total={view.doc.numPages} onPage={setPage} />
            <PageCanvas
              doc={view.doc}
              index={page}
              label={t('edit.preview', { page: page + 1 })}
              onGeometry={(g) => geometries.current.set(page, g)}
            >
              {(g) => (
                <div
                  className="overlay overlay-draw"
                  onPointerDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const p = local(e, g);
                    const key = nextKey.current++;
                    drawing.current = { key, ...p };
                    setMarks((all) => [...all, { key, page, x: p.x, y: p.y, width: 1, height: 1 }]);
                  }}
                  onPointerMove={(e) => {
                    const d = drawing.current;
                    if (!d) return;
                    const p = local(e, g);
                    update(d.key, {
                      page,
                      x: Math.min(d.x, p.x),
                      y: Math.min(d.y, p.y),
                      width: Math.abs(p.x - d.x),
                      height: Math.abs(p.y - d.y),
                    });
                  }}
                  onPointerUp={() => {
                    const d = drawing.current;
                    drawing.current = null;
                    if (d) setMarks((all) => all.filter((m) => m.key !== d.key || (m.width >= 4 && m.height >= 4)));
                  }}
                >
                  {onPage.map((m) => (
                    <MovableBox
                      key={m.key}
                      box={m}
                      geometry={g}
                      className="box-redact"
                      describedBy={helpId}
                      label={t('redact.box', { n: marks.indexOf(m) + 1 })}
                      onChange={(box) => update(m.key, box)}
                      onRemove={() => setMarks((all) => all.filter((q) => q.key !== m.key))}
                    />
                  ))}
                </div>
              )}
            </PageCanvas>
          </>
        )}
        {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
        <div className="actions sticky-actions">
          <button type="button" className="button button-primary button-big" onClick={() => void save()}>
            {t('redact.save')}
          </button>
        </div>
      </section>
    </div>
  );
}
