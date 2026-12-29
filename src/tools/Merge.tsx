import { useState } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { FileDrop } from '../components/FileDrop';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { errorMessage, ToolHeader } from '../components/Tool';
import { formatSize } from '../i18n';
import { merge } from '../lib/ops';

type State =
  { kind: 'idle' } | { kind: 'running' } | { kind: 'done'; file: PdfFile } | { kind: 'error'; message: string };

export default function Merge() {
  const { t, locale, file: handed } = useApp();
  const [files, setFiles] = useState<PdfFile[]>(() => (handed ? [handed] : []));
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [announce, setAnnounce] = useState('');

  function move(index: number, by: number) {
    const target = index + by;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    setFiles(next);
    setAnnounce(`${item?.name ?? ''}: ${target + 1} / ${next.length}`);
  }

  async function start() {
    setState({ kind: 'running' });
    try {
      const bytes = await merge(files);
      setState({ kind: 'done', file: { name: 'merged.pdf', bytes } });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done') {
    return (
      <>
        <ToolHeader id="merge" lead={t('merge.lead')} />
        <Result
          tool="merge"
          file={state.file}
          onReset={() => {
            setFiles([]);
            setState({ kind: 'idle' });
          }}
        />
      </>
    );
  }

  return (
    <>
      <ToolHeader id="merge" lead={t('merge.lead')} />
      {files.length > 0 && (
        <section className="panel" aria-labelledby="merge-list">
          <h2 id="merge-list">{t('merge.list')}</h2>
          <ol className="file-list">
            {files.map((file, i) => (
              <li key={`${file.name}-${i}`}>
                <span className="file-index" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="file-name">{file.name}</span>
                <span className="file-size">{formatSize(file.bytes.length, locale)}</span>
                <span className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={`${t('merge.up')}: ${file.name}`}
                  >
                    <Icon name="up" size={20} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => move(i, 1)}
                    disabled={i === files.length - 1}
                    aria-label={`${t('merge.down')}: ${file.name}`}
                  >
                    <Icon name="down" size={20} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setFiles(files.filter((_, k) => k !== i))}
                    aria-label={`${t('merge.remove')}: ${file.name}`}
                  >
                    <Icon name="close" size={20} />
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <p className="visually-hidden" aria-live="polite">
            {announce}
          </p>
        </section>
      )}
      <FileDrop multiple onFiles={(added) => setFiles((current) => [...current, ...added])} />
      {state.kind === 'running' && <Progress />}
      {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
      {files.length > 0 && state.kind !== 'running' && (
        <div className="actions">
          {files.length < 2 && <p className="hint">{t('merge.needTwo')}</p>}
          <button
            type="button"
            className="button button-primary button-big"
            disabled={files.length < 2}
            onClick={() => void start()}
          >
            {t('merge.start', { count: files.length })}
          </button>
        </div>
      )}
    </>
  );
}
