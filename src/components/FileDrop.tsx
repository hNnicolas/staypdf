import { useId, useRef, useState, type DragEvent } from 'react';
import { formatSize } from '../i18n';
import { readFile } from '../lib/download';
import { isEncrypted, isPdf, openPdf, PasswordError } from '../lib/pdf';
import { useApp, type PdfFile } from './context';
import { Icon } from './Icon';
import { Notice } from './Notice';

/** Above this share of the device memory a file may make the page slow or crash it. */
function sizeLimit(): number {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return memory * 40_000_000;
}

type Step =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'big'; file: File }
  | { kind: 'password'; name: string; bytes: Uint8Array; wrong: boolean }
  | { kind: 'error'; message: string };

export function FileDrop({ multiple = false, onFiles }: { multiple?: boolean; onFiles: (files: PdfFile[]) => void }) {
  const { t, locale } = useApp();
  const inputId = useId();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [dragging, setDragging] = useState(false);
  const queue = useRef<File[]>([]);
  const ready = useRef<PdfFile[]>([]);

  async function next(skipSizeCheck = false) {
    const file = queue.current[0];
    if (!file) {
      const files = ready.current;
      ready.current = [];
      setStep({ kind: 'idle' });
      if (files.length > 0) onFiles(files);
      return;
    }
    if (!skipSizeCheck && file.size > sizeLimit()) {
      setStep({ kind: 'big', file });
      return;
    }
    setStep({ kind: 'reading' });
    const bytes = await readFile(file);
    if (!isPdf(bytes)) {
      queue.current = [];
      setStep({ kind: 'error', message: t('file.notPdf') });
      return;
    }
    if (await isEncrypted(bytes)) {
      setStep({ kind: 'password', name: file.name, bytes, wrong: false });
      return;
    }
    try {
      await openPdf(bytes);
    } catch {
      queue.current = [];
      setStep({ kind: 'error', message: t('file.unreadable') });
      return;
    }
    queue.current.shift();
    ready.current.push({ name: file.name, bytes });
    await next();
  }

  function start(files: FileList | null) {
    if (!files || files.length === 0) return;
    queue.current = multiple ? [...files] : [files[0] as File];
    ready.current = [];
    void next();
  }

  async function submitPassword(name: string, bytes: Uint8Array, password: string) {
    try {
      await openPdf(bytes, password);
    } catch (error) {
      if (error instanceof PasswordError) {
        setStep({ kind: 'password', name, bytes, wrong: true });
        return;
      }
      queue.current = [];
      setStep({ kind: 'error', message: t('file.unreadable') });
      return;
    }
    queue.current.shift();
    ready.current.push({ name, bytes, password });
    await next();
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    start(event.dataTransfer.files);
  }

  if (step.kind === 'password') {
    return (
      <PasswordForm
        key={step.name}
        name={step.name}
        wrong={step.wrong}
        onSubmit={(pw) => void submitPassword(step.name, step.bytes, pw)}
      />
    );
  }

  return (
    <div
      className={`drop${dragging ? ' drop-active' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <input
        id={inputId}
        className="visually-hidden-input"
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        onChange={(e) => {
          start(e.currentTarget.files);
          e.currentTarget.value = '';
        }}
      />
      <label htmlFor={inputId} className="button button-primary button-big">
        <Icon name="file" />
        {multiple ? t('file.chooseMany') : t('file.choose')}
      </label>
      <p className="drop-hint" aria-hidden="true">
        {multiple ? t('file.dropMany') : t('file.drop')}
      </p>
      <p className="drop-privacy">
        <Icon name="lock" size={18} />
        {t('file.privacy')}
      </p>
      {step.kind === 'reading' && (
        <p role="status" className="drop-status">
          {t('file.reading')}
        </p>
      )}
      {step.kind === 'error' && <Notice tone="error">{step.message}</Notice>}
      {step.kind === 'big' && (
        <Notice tone="warn">
          <p>{t('file.tooBig', { size: formatSize(step.file.size, locale) })}</p>
          <button type="button" className="button" onClick={() => void next(true)}>
            {t('file.openAnyway')}
          </button>
        </Notice>
      )}
    </div>
  );
}

function PasswordForm({
  name,
  wrong,
  onSubmit,
}: {
  name: string;
  wrong: boolean;
  onSubmit: (password: string) => void;
}) {
  const { t } = useApp();
  const id = useId();
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  return (
    <form
      className="panel password"
      onSubmit={(e) => {
        e.preventDefault();
        if (value) onSubmit(value);
      }}
    >
      <h2>{t('password.title')}</h2>
      <p className="file-name">{name}</p>
      <p id={`${id}-help`}>{t('password.help')}</p>
      <label htmlFor={id}>{t('password.label')}</label>
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        autoComplete="off"
        autoFocus
        value={value}
        aria-describedby={`${id}-help${wrong ? ` ${id}-error` : ''}`}
        aria-invalid={wrong || undefined}
        onChange={(e) => setValue(e.currentTarget.value)}
      />
      {wrong && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t('password.wrong')}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={shown} onChange={(e) => setShown(e.currentTarget.checked)} />
        {t('password.show')}
      </label>
      <button type="submit" className="button button-primary">
        {t('password.submit')}
      </button>
    </form>
  );
}
