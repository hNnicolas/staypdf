import { useEffect, useId, useRef, useState } from 'react';
import { newFileId, useApp, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { useDrop } from '../../components/ui/useDrop';
import { formatSize } from '../../i18n';
import { JobError, runJob } from '../../lib/pdf/jobs';
import { errorKey } from './errors';

/** Above this, a file may slow down or crash the tab: we ask first. */
function comfortableSize(): number {
  const { deviceMemory = 4 } = navigator as Navigator & { deviceMemory?: number };
  return deviceMemory * 25_000_000;
}

const supported = () =>
  typeof WebAssembly === 'object' && typeof OffscreenCanvas === 'function' && typeof Array.prototype.at === 'function';

type Step =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'big'; source: File }
  | { kind: 'password'; source: File; wrong: boolean }
  | { kind: 'error'; message: string };

interface Props {
  onFile: (file: PdfFile) => void;
  /** Next to a more important button, and for several files at once. */
  quiet?: boolean;
}

export function FileDrop({ onFile, quiet = false }: Props) {
  const { t, locale } = useApp();
  const id = useId();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const abort = useRef<AbortController | null>(null);
  const waiting = useRef<File[]>([]);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => () => abort.current?.abort(), []);

  async function open(
    source: File,
    { sizeChecked = false, password }: { sizeChecked?: boolean; password?: string } = {},
  ) {
    if (!supported()) {
      setStep({ kind: 'error', message: t('file.oldBrowser') });
      return;
    }
    if (!sizeChecked && source.size > comfortableSize()) {
      setStep({ kind: 'big', source });
      return;
    }
    setStep({ kind: 'reading' });
    abort.current = new AbortController();
    try {
      const bytes = new Uint8Array(await source.arrayBuffer());
      const opened = await runJob('open', { bytes, password }, { signal: abort.current.signal });
      setStep({ kind: 'idle' });
      onFile({ id: newFileId(), name: source.name, ...opened });
      next();
    } catch (error) {
      if (error instanceof JobError && (error.code === 'needs_password' || error.code === 'wrong_password')) {
        setStep({ kind: 'password', source, wrong: error.code === 'wrong_password' });
        return;
      }
      const key = errorKey(error);
      if (key && quiet) {
        setFailed((all) => [...all, `${source.name}\u00a0: ${t(key)}`]);
        setStep({ kind: 'idle' });
      } else {
        setStep(key ? { kind: 'error', message: t(key) } : { kind: 'idle' });
      }
      if (key) next();
      else waiting.current = [];
    }
  }

  function next() {
    const source = waiting.current.shift();
    if (source) void open(source);
  }

  function start(sources: File[]) {
    waiting.current = quiet ? sources : sources.slice(0, 1);
    setFailed([]);
    next();
  }

  const dragging = useDrop(start);

  if (step.kind === 'reading') return <Progress label={t('file.reading')} onCancel={() => abort.current?.abort()} />;
  if (step.kind === 'password') {
    return (
      <PasswordForm
        name={step.source.name}
        wrong={step.wrong}
        onCancel={() => {
          setStep({ kind: 'idle' });
          next();
        }}
        onSubmit={(password) => void open(step.source, { sizeChecked: true, password })}
      />
    );
  }

  return (
    <div className="stack">
      <input
        id={id}
        className="visually-hidden file-input"
        type="file"
        accept="application/pdf,.pdf"
        multiple={quiet}
        onChange={(event) => {
          const sources = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = '';
          start(sources);
        }}
      />
      <label htmlFor={id} className={quiet ? 'button' : 'button button-main button-big'}>
        <Icon name="file" />
        {t('file.choose')}
      </label>
      <p className="muted drop-hint">{t('file.drop')}</p>
      {!quiet && (
        <p className="with-icon private">
          <Icon name="lock" />
          {t('file.private')}
        </p>
      )}
      {failed.length > 0 && (
        <Notice tone="error">
          {failed.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </Notice>
      )}
      {step.kind === 'error' && <Notice tone="error">{step.message}</Notice>}
      {step.kind === 'big' && (
        <Notice tone="warn" live>
          <p>{t('file.big', { size: formatSize(step.source.size, locale) })}</p>
          <button type="button" className="button" onClick={() => void open(step.source, { sizeChecked: true })}>
            {t('file.openAnyway')}
          </button>
        </Notice>
      )}
      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          {t('file.dropNow')}
        </div>
      )}
    </div>
  );
}

interface PasswordProps {
  name: string;
  wrong: boolean;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

function PasswordForm({ name, wrong, onSubmit, onCancel }: PasswordProps) {
  const { t } = useApp();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  useEffect(() => input.current?.focus(), []);
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (value) onSubmit(value);
      }}
    >
      <h2>{t('password.title')}</h2>
      <p id={`${id}-help`}>
        {t('password.help')} <strong className="file-line">{name}</strong>
      </p>
      {wrong && (
        <Notice tone="error">
          <span id={`${id}-error`}>{t('password.wrong')}</span>
        </Notice>
      )}
      <div className="field">
        <label htmlFor={id}>{t('password.label')}</label>
        <input
          ref={input}
          id={id}
          className="input"
          type={shown ? 'text' : 'password'}
          autoComplete="off"
          value={value}
          aria-describedby={wrong ? `${id}-error ${id}-help` : `${id}-help`}
          aria-invalid={wrong || undefined}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={shown} onChange={(event) => setShown(event.currentTarget.checked)} />
        {t('password.show')}
      </label>
      <div className="row">
        <button type="submit" className="button button-main">
          {t('password.submit')}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          {t('file.other')}
        </button>
      </div>
    </form>
  );
}
