import { useId, useState } from 'react';
import { useApp, type PdfFile } from '../components/context';
import { Notice } from '../components/Notice';
import { Progress } from '../components/Progress';
import { Result } from '../components/Result';
import { errorMessage, SingleFileTool } from '../components/Tool';
import { outputName } from '../lib/download';
import { protect, unlock } from '../lib/ops';

type State =
  | { kind: 'idle' }
  | { kind: 'running' }
  | { kind: 'done'; file: PdfFile; unlocked: boolean }
  | { kind: 'error'; message: string };

export default function Protect() {
  const { t } = useApp();
  return (
    <SingleFileTool id="protect" lead={t('protect.lead')}>
      {(file, reset) => <Run key={file.name + file.bytes.length} file={file} reset={reset} />}
    </SingleFileTool>
  );
}

function Run({ file, reset }: { file: PdfFile; reset: () => void }) {
  const { t } = useApp();
  const id = useId();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const isProtected = file.password !== undefined;

  const problem = !password ? t('protect.empty') : password !== confirm ? t('protect.mismatch') : null;

  async function run(action: 'protect' | 'unlock') {
    setState({ kind: 'running' });
    try {
      if (action === 'unlock') {
        const bytes = await unlock(file);
        setState({ kind: 'done', file: { name: outputName(file.name, 'unlocked'), bytes }, unlocked: true });
      } else {
        const bytes = await protect(file, password);
        setState({
          kind: 'done',
          file: { name: outputName(file.name, 'protected'), bytes, password },
          unlocked: false,
        });
      }
    } catch (error) {
      setState({ kind: 'error', message: errorMessage(error, t) });
    }
  }

  if (state.kind === 'done') {
    return (
      <Result
        tool="protect"
        file={state.file}
        onReset={reset}
        notes={
          state.unlocked ? (
            <Notice tone="ok">{t('protect.unlocked')}</Notice>
          ) : (
            <Notice tone="warn">{t('protect.keep')}</Notice>
          )
        }
      />
    );
  }
  if (state.kind === 'running') return <Progress />;

  if (isProtected) {
    return (
      <div className="panel">
        <h2>{t('protect.remove')}</h2>
        {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
        <button type="button" className="button button-primary button-big" onClick={() => void run('unlock')}>
          {t('protect.unlockStart')}
        </button>
      </div>
    );
  }

  return (
    <form
      className="panel"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!problem) void run('protect');
      }}
    >
      <h2>{t('protect.add')}</h2>
      <p className="hint">{t('protect.notProtected')}</p>
      <label htmlFor={`${id}-new`}>{t('protect.new')}</label>
      <input
        id={`${id}-new`}
        type="password"
        autoComplete="new-password"
        value={password}
        aria-describedby={`${id}-help`}
        onChange={(e) => setPassword(e.currentTarget.value)}
      />
      <p id={`${id}-help`} className="hint">
        {password.length > 0 && password.length < 8 ? t('protect.weak') : t('protect.keep')}
      </p>
      <label htmlFor={`${id}-confirm`}>{t('protect.confirm')}</label>
      <input
        id={`${id}-confirm`}
        type="password"
        autoComplete="new-password"
        value={confirm}
        aria-invalid={(tried && problem !== null) || undefined}
        aria-describedby={tried && problem ? `${id}-error` : undefined}
        onChange={(e) => setConfirm(e.currentTarget.value)}
      />
      {tried && problem && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {problem}
        </p>
      )}
      {state.kind === 'error' && <Notice tone="error">{state.message}</Notice>}
      <button type="submit" className="button button-primary button-big">
        {t('protect.start')}
      </button>
    </form>
  );
}
