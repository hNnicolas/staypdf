import { useRef, useState } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { Steps } from '../../components/ui/Steps';
import { formatSize, type Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { runJob, type CompressLevel, type CompressResult } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';

const LEVELS: CompressLevel[] = ['best', 'balanced', 'small'];

export default function Compress({ file }: { file: PdfFile }) {
  const { t, locale, go } = useApp();
  const [level, setLevel] = useState<CompressLevel>('balanced');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [error, setError] = useState<Key | null>(null);
  const abort = useRef<AbortController | null>(null);

  async function start() {
    abort.current = new AbortController();
    setError(null);
    setProgress({ done: 0, total: 0 });
    try {
      setResult(
        await runJob(
          'compress',
          { bytes: file.bytes, level },
          {
            signal: abort.current.signal,
            timeoutMs: 600_000,
            onProgress: (done, total) => setProgress({ done, total }),
          },
        ),
      );
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setProgress(null);
    }
  }

  const before = file.bytes.length;
  const skipped = result && result.skipped > 0 && <Notice>{t.plural('compress.skipped', result.skipped)}</Notice>;
  if (result && result.bytes.length >= before * 0.99) {
    return (
      <>
        <Steps current={4} onBack={() => setResult(null)} />
        <div className="stack">
          <Heading>{t('compress.noGainTitle')}</Heading>
          <p>{t('compress.noGain', { size: formatSize(before, locale) })}</p>
          {skipped}
          <div className="row">
            <button type="button" className="button button-main" onClick={() => go('home')}>
              {t('compress.keep')}
            </button>
            <button type="button" className="button" onClick={() => setResult(null)}>
              {t('compress.otherLevel')}
            </button>
          </div>
        </div>
      </>
    );
  }
  if (result) {
    const after = result.bytes.length;
    const name = outputName(file.name, t('compress.suffix'));
    return (
      <Result
        name={name}
        bytes={result.bytes}
        details={t('compress.sizes', {
          before: formatSize(before, locale),
          after: formatSize(after, locale),
          percent: Math.round((1 - after / before) * 100),
        })}
        downloadLabel={t('compress.download')}
        next={{ ...file, name, bytes: result.bytes }}
        notes={skipped}
        onBack={() => setResult(null)}
      />
    );
  }
  return (
    <>
      <ToolHead title={t('compress.title')} file={file}>
        <p>{t('compress.now', { size: formatSize(before, locale) })}</p>
      </ToolHead>
      {progress ? (
        <Progress
          label={
            progress.total > 0
              ? t('compress.image', { done: Math.min(progress.done + 1, progress.total), total: progress.total })
              : undefined
          }
          {...progress}
          onCancel={() => abort.current?.abort()}
        />
      ) : (
        <form
          className="stack narrow"
          onSubmit={(event) => {
            event.preventDefault();
            void start();
          }}
        >
          <fieldset className="choices">
            <legend>{t('compress.level')}</legend>
            {LEVELS.map((value) => (
              <label key={value} className="choice">
                <input type="radio" name="level" checked={level === value} onChange={() => setLevel(value)} />
                <span>
                  <strong>{t(`compress.${value}`)}</strong>
                  <span className="muted">{t(`compress.${value}Help`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="muted">{t('compress.textKept')}</p>
          {error && <Notice tone="error">{t(error)}</Notice>}
          <button type="submit" className="button button-main button-big">
            <Icon name="compress" />
            {t('compress.start')}
          </button>
        </form>
      )}
    </>
  );
}
