import { useEffect, useId, useRef, useState } from 'react';
import { newFileId, useApp } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { Steps } from '../../components/ui/Steps';
import { useDrop } from '../../components/ui/useDrop';
import type { Key } from '../../i18n';
import { withExtension } from '../../lib/images/formats';
import { JobError, runJob, type JobMap } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';

const POINTS = [1, 2, 3] as const;

function problemKey(problem: unknown): Key | undefined {
  if (problem instanceof JobError && problem.code === 'old_office') return 'office.old';
  if (problem instanceof JobError && problem.code === 'unreadable') return 'office.unreadable';
  return errorKey(problem);
}

export function Office() {
  const { t, go } = useApp();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<(JobMap['office']['output'] & { name: string }) | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function convert(file: File) {
    if (busy || result) return;
    setError(null);
    setBusy(true);
    abort.current = new AbortController();
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const made = await runJob('office', { bytes, name: file.name }, { signal: abort.current.signal });
      setResult({ ...made, name: withExtension(file.name, 'pdf') });
    } catch (problem) {
      setError(problemKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }
  const dragging = useDrop(([file]) => file && void convert(file));

  if (result) {
    const { name, bytes, pages, missing } = result;
    return (
      <Result
        name={name}
        bytes={bytes}
        downloadLabel={t('images.downloadPdf')}
        next={{ id: newFileId(), name, bytes, pages, signed: false, wasProtected: false }}
        anotherLabel={t('images.home')}
        notes={
          <>
            {missing && <Notice tone="warn">{t('office.missing')}</Notice>}
            <Notice tone="info">{t('office.check')}</Notice>
          </>
        }
        onBack={() => setResult(null)}
      />
    );
  }

  return (
    <>
      <Steps current={1} onBack={() => go('home')} />
      <div className="stack narrow">
        <Heading>{t('office.title')}</Heading>
        <p className="lead">{t('office.lead')}</p>
        {busy ? (
          <Progress label={t('office.working')} onCancel={() => abort.current?.abort()} />
        ) : (
          <>
            <div>
              <input
                id={id}
                className="visually-hidden file-input"
                type="file"
                accept=".docx,.docm,.dotx,.xlsx,.xlsm,.xltx,.pptx,.pptm,.ppsx,.potx,.txt,.csv,.tsv"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void convert(file);
                }}
              />
              <label htmlFor={id} className="button button-main button-big">
                <Icon name="file" />
                {t('office.choose')}
              </label>
            </div>
            <p className="muted drop-hint">{t('file.drop')}</p>
            <p className="with-icon private">
              <Icon name="lock" />
              {t('file.private')}
            </p>
            {error && <Notice tone="error">{t(error)}</Notice>}
            <section className="prose">
              <h2>{t('start.know')}</h2>
              <ul>
                {POINTS.map((n) => (
                  <li key={n}>{t(`office.${n}`)}</li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
      {dragging && !busy && (
        <div className="drop-overlay" aria-hidden="true">
          {t('office.dropNow')}
        </div>
      )}
    </>
  );
}
