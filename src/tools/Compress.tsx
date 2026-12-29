import { useRef, useState } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Notice } from '../components/Notice';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { errorMessage, SingleFileTool } from '../components/Tool';
import { compress, type Level } from '../lib/compress';
import { outputName } from '../lib/download';

const LEVELS: Level[] = ['light', 'medium', 'strong'];

export default function Compress() {
  const { t } = useApp();
  return (
    <SingleFileTool id="compress" lead={t('compress.lead')}>
      {(file, reset) => <Run key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

type State =
  | { kind: 'idle' }
  | { kind: 'running'; done: number; total: number }
  | { kind: 'done'; file: PdfFile; skipped: number; gained: boolean }
  | { kind: 'error'; message: string };

function Run({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const [level, setLevel] = useState<Level>('medium');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const abort = useRef<AbortController | null>(null);

  async function start() {
    abort.current = new AbortController();
    setState({ kind: 'running', done: 0, total: 0 });
    try {
      const result = await compress(
        file,
        level,
        (done, total) => setState({ kind: 'running', done, total }),
        abort.current.signal,
      );
      const gained = result.bytes.length < file.bytes.length;
      const bytes = gained ? result.bytes : file.bytes;
      setState({
        kind: 'done',
        file: { name: outputName(file.name, 'compressed'), bytes, password: file.password },
        skipped: result.skipped,
        gained,
      });
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done') {
    const percent = Math.round((1 - state.file.bytes.length / file.bytes.length) * 100);
    return (
      <Result
        tool="compress"
        file={state.file}
        before={file.bytes.length}
        onReset={reset}
        notes={
          <>
            {state.gained ? (
              <p className="result-gain">{t('compress.gain', { percent })}</p>
            ) : (
              <Notice tone="info">{t('compress.noGain')}</Notice>
            )}
            {state.skipped > 0 && <Notice tone="info">{t('compress.skipped', { count: state.skipped })}</Notice>}
          </>
        }
      />
    );
  }
  if (state.kind === 'running') {
    return (
      <Progress
        label={state.total ? t('progress.image', { done: state.done, total: state.total }) : undefined}
        done={state.done}
        total={state.total}
        onCancel={() => abort.current?.abort()}
      />
    );
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <fieldset className="choices">
        <legend>{t('compress.level')}</legend>
        {LEVELS.map((value) => (
          <label key={value} className="choice">
            <input type="radio" name="level" value={value} checked={level === value} onChange={() => setLevel(value)} />
            <span className="choice-label">{t(`compress.${value}`)}</span>
            <span className="choice-help">{t(`compress.${value}Help`)}</span>
          </label>
        ))}
      </fieldset>
      {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
      <button type="submit" className="button button-primary button-big">
        {t('compress.start')}
      </button>
    </form>
  );
}
