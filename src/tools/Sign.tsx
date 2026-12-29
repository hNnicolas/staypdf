import { useId, useRef, useState, type PointerEvent } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Losses } from '../components/Losses';
import { MovableBox } from '../components/MovableBox';
import { Notice } from '../components/Notice';
import { PageCanvas, type PageGeometry } from '../components/PageCanvas';
import { PagePager } from '../components/PagePager';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { SignaturePad, type Signature } from '../components/SignaturePad';
import { errorMessage, SingleFileTool } from '../components/Tool';
import { usePdfView } from '../components/usePdfView';
import { stampImages } from '../lib/annotate';
import { outputName } from '../lib/download';
import { toPlacement, type Box } from '../lib/geometry';

interface Placed extends Box {
  key: number;
  signature: Signature;
}

type State =
  { kind: 'idle' } | { kind: 'running' } | { kind: 'done'; file: PdfFile } | { kind: 'error'; message: string };

export default function Sign() {
  const { t } = useApp();
  return (
    <SingleFileTool id="sign" lead={t('sign.lead')}>
      {(file, reset) => <Signer key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

function Signer({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const helpId = useId();
  const view = usePdfView(file);
  const [signature, setSignature] = useState<Signature | null>(null);
  const [page, setPage] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const geometries = useRef(new Map<number, PageGeometry>());
  const nextKey = useRef(1);

  function place(g: PageGeometry, cx: number, cy: number) {
    if (!signature) {
      setState({ kind: 'error', message: t('sign.make') });
      return;
    }
    const width = Math.min(g.width * 0.35, 200);
    const height = width / signature.ratio;
    const box = {
      page,
      width,
      height,
      x: Math.min(Math.max(cx - width / 2, 0), g.width - width),
      y: Math.min(Math.max(cy - height / 2, 0), g.height - height),
    };
    setPlaced((current) => [...current, { ...box, key: nextKey.current++, signature }]);
    setState({ kind: 'idle' });
  }

  function onPagePointer(event: PointerEvent<HTMLDivElement>, g: PageGeometry) {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    place(g, (event.clientX - rect.left) / g.scale, (event.clientY - rect.top) / g.scale);
  }

  async function save() {
    if (placed.length === 0) {
      setState({ kind: 'error', message: t('sign.none') });
      return;
    }
    setState({ kind: 'running' });
    try {
      if (view.status !== 'ready') throw new Error('not_ready');
      const stamps = await Promise.all(
        placed.map(async (p) => {
          const pdfPage = await view.doc.getPage(p.page + 1);
          const viewport = pdfPage.getViewport({ scale: 1 });
          const placement = toPlacement(p, (x, y) => viewport.convertToPdfPoint(x, y) as [number, number]);
          return { ...placement, png: p.signature.png };
        }),
      );
      const bytes = await stampImages(file, stamps);
      setState({ kind: 'done', file: { name: outputName(file.name, 'signed'), bytes, password: file.password } });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done')
    return <Result tool="sign" file={state.file} onReset={reset} notes={<Notice>{t('sign.notice')}</Notice>} />;
  if (view.status === 'error') return <Notice tone="error">{t('file.unreadable')}</Notice>;
  if (state.kind === 'running') return <Progress />;

  const onPage = placed.filter((p) => p.page === page);
  return (
    <div className="workspace">
      <aside className="panel side">
        <SignaturePad onChange={setSignature} />
        {signature && (
          <p className="hint" role="status">
            {t('sign.ready')}
          </p>
        )}
        <Notice>{t('sign.notice')}</Notice>
        <Losses file={file} signatureOnly />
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
                <div className="overlay overlay-place" onPointerUp={(e) => onPagePointer(e, g)}>
                  {onPage.map((p) => (
                    <MovableBox
                      key={p.key}
                      box={p}
                      geometry={g}
                      keepRatio
                      className="box-signature"
                      describedBy={helpId}
                      label={t('sign.placed', { n: placed.indexOf(p) + 1, page: p.page + 1 })}
                      onChange={(box) => setPlaced((all) => all.map((q) => (q.key === p.key ? { ...q, ...box } : q)))}
                      onRemove={() => setPlaced((all) => all.filter((q) => q.key !== p.key))}
                    >
                      <img src={p.signature.url} alt="" draggable={false} />
                    </MovableBox>
                  ))}
                </div>
              )}
            </PageCanvas>
            <p id={helpId} className="hint">
              {t('sign.moveHelp')}
            </p>
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={!signature}
                onClick={() => {
                  const g = geometries.current.get(page);
                  if (g) place(g, g.width / 2, g.height * 0.8);
                }}
              >
                {t('sign.place')}
              </button>
            </div>
            {placed.length > 0 && (
              <ul className="placed">
                {placed.map((p, i) => (
                  <li key={p.key}>
                    <span>{t('sign.placed', { n: i + 1, page: p.page + 1 })}</span>
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={() => setPlaced((all) => all.filter((q) => q.key !== p.key))}
                    >
                      {t('sign.remove')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
        <div className="actions sticky-actions">
          <button type="button" className="button button-primary button-big" onClick={() => void save()}>
            {t('sign.save')}
          </button>
        </div>
      </section>
    </div>
  );
}
