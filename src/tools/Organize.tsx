import { useEffect, useState } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Icon } from '../components/Icon';
import { Losses } from '../components/Losses';
import { Notice } from '../components/Notice';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { errorMessage, SingleFileTool } from '../components/Tool';
import { usePdfView } from '../components/usePdfView';
import { outputName } from '../lib/download';
import { organize } from '../lib/ops';
import { thumbnail } from '../lib/render';

interface Item {
  index: number;
  rotate: number;
  removed: boolean;
}

type State =
  { kind: 'idle' } | { kind: 'running' } | { kind: 'done'; file: PdfFile } | { kind: 'error'; message: string };

export default function Organize() {
  const { t } = useApp();
  return (
    <SingleFileTool id="organize" lead={t('organize.lead')}>
      {(file, reset) => <Pages key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

function Pages({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const view = usePdfView(file);
  const [edited, setItems] = useState<Item[] | null>(null);
  const items =
    edited ??
    (view.status === 'ready'
      ? Array.from({ length: view.doc.numPages }, (_, index) => ({ index, rotate: 0, removed: false }))
      : []);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [announce, setAnnounce] = useState('');

  useEffect(() => {
    if (view.status !== 'ready') return;
    const count = view.doc.numPages;
    let alive = true;
    const urls: string[] = [];
    void (async () => {
      for (let i = 1; i <= count && alive; i++) {
        const url = await thumbnail(view.doc, i);
        urls.push(url);
        if (alive) setThumbs([...urls]);
      }
    })();
    return () => {
      alive = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [view]);

  function update(position: number, change: Partial<Item>) {
    setItems(items.map((item, i) => (i === position ? { ...item, ...change } : item)));
  }

  function move(position: number, by: number) {
    const target = position + by;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(position, 1);
    if (!item) return;
    next.splice(target, 0, item);
    setItems(next);
    setAnnounce(`${t('organize.page', { n: item.index + 1 })}: ${target + 1} / ${next.length}`);
  }

  async function save() {
    const kept = items.filter((item) => !item.removed);
    if (kept.length === 0) {
      setState({ kind: 'error', message: t('organize.allRemoved') });
      return;
    }
    setState({ kind: 'running' });
    try {
      const bytes = await organize(file, kept);
      setState({ kind: 'done', file: { name: outputName(file.name, 'organized'), bytes } });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done') return <Result tool="organize" file={state.file} onReset={reset} />;
  if (view.status === 'error') return <Notice tone="error">{t('file.unreadable')}</Notice>;
  if (view.status === 'loading' || state.kind === 'running') return <Progress />;

  return (
    <>
      <Losses file={file} />
      <section aria-labelledby="pages-title">
        <h2 id="pages-title" className="visually-hidden">
          {t('organize.list')}
        </h2>
        <ol className="thumbs">
          {items.map((item, position) => {
            const name = t('organize.page', { n: item.index + 1 });
            return (
              <li key={item.index} className={item.removed ? 'thumb thumb-removed' : 'thumb'}>
                <div className="thumb-image">
                  {thumbs[item.index] ? (
                    <img src={thumbs[item.index]} alt="" style={{ transform: `rotate(${item.rotate}deg)` }} />
                  ) : (
                    <span className="page-loading" />
                  )}
                </div>
                <p className="thumb-label">
                  {name}
                  {item.removed && <span className="tag">{t('organize.removed')}</span>}
                </p>
                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    disabled={position === 0}
                    onClick={() => move(position, -1)}
                    aria-label={`${t('organize.left')}: ${name}`}
                  >
                    <Icon name="left" size={20} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => update(position, { rotate: (item.rotate + 90) % 360 })}
                    aria-label={`${t('organize.rotate')}: ${name}`}
                  >
                    <Icon name="rotate" size={20} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={position === items.length - 1}
                    onClick={() => move(position, 1)}
                    aria-label={`${t('organize.right')}: ${name}`}
                  >
                    <Icon name="right" size={20} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => update(position, { removed: !item.removed })}
                    aria-label={`${item.removed ? t('organize.restore') : t('organize.delete')}: ${name}`}
                  >
                    <Icon name={item.removed ? 'undo' : 'close'} size={20} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="visually-hidden" aria-live="polite">
          {announce}
        </p>
      </section>
      {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
      <div className="actions sticky-actions">
        <button type="button" className="button button-primary button-big" onClick={() => void save()}>
          {t('organize.save')}
        </button>
      </div>
    </>
  );
}
