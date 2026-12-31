import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { LOCALES, type Key } from '../../i18n';
import { runJob, type CertificateInfo, type Signer } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';

const KINDS = ['none', 'file', 'own'] as const;

/** Without `signer`, the chosen way is not ready yet. */
export interface SignerState {
  kind: (typeof KINDS)[number];
  signer?: Signer;
  holder?: string;
}

interface Props {
  value: SignerState;
  onChange: (value: SignerState) => void;
  /** Someone already signed this file. */
  signedBefore: boolean;
}

export function SignerChoice({ value, onChange, signedBefore }: Props) {
  const { t } = useApp();
  const id = useId();
  return (
    <div className="stack">
      <fieldset className="choices">
        <legend>{t('certificate.title')}</legend>
        {KINDS.map((kind) => (
          <label key={kind} className="choice">
            <input type="radio" name={id} checked={value.kind === kind} onChange={() => onChange({ kind })} />
            <span>
              <strong>{t(`certificate.${kind}`)}</strong>
              <span className="muted">{t(`certificate.${kind}Help`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {value.kind === 'file' && <CertificateFile onChange={(ready) => onChange({ kind: 'file', ...ready })} />}
      {value.kind === 'own' && (
        <div className="field">
          <label htmlFor={`${id}-name`}>{t('certificate.name')}</label>
          <input
            id={`${id}-name`}
            className="input"
            type="text"
            autoComplete="name"
            maxLength={64}
            defaultValue={value.holder}
            onChange={(event) => {
              const holder = event.currentTarget.value.trim();
              onChange(
                holder
                  ? { kind: 'own', holder, signer: { name: holder, unit: t('certificate.unit') } }
                  : { kind: 'own' },
              );
            }}
          />
        </div>
      )}
      {value.kind !== 'none' && signedBefore && <Notice>{t('certificate.keepOthers')}</Notice>}
    </div>
  );
}

function CertificateFile({ onChange }: { onChange: (ready: Pick<SignerState, 'signer' | 'holder'>) => void }) {
  const { t, locale } = useApp();
  const id = useId();
  const [source, setSource] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [info, setInfo] = useState<CertificateInfo | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  function reset() {
    setInfo(null);
    setError(null);
    onChange({});
  }

  async function open(file: File) {
    abort.current = new AbortController();
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const found = await runJob('readCertificate', { bytes, password }, { signal: abort.current.signal });
      setInfo(found);
      onChange({ signer: { bytes, password }, holder: found.holder });
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  const date = (value: Date) => new Intl.DateTimeFormat(LOCALES[locale].tag, { dateStyle: 'long' }).format(value);
  const now = new Date();

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (source) void open(source);
        else setError('certificate.missing');
      }}
    >
      <div>
        <input
          id={`${id}-file`}
          className="visually-hidden file-input"
          type="file"
          accept=".p12,.pfx,application/x-pkcs12"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            setSource(file);
            reset();
          }}
        />
        <label htmlFor={`${id}-file`} className="button">
          <Icon name="file" />
          {t('certificate.choose')}
        </label>
      </div>
      {source && (
        <p className="with-icon muted file-line">
          <Icon name="file" />
          {source.name}
        </p>
      )}
      {source && !info && (
        <>
          <div className="field">
            <label htmlFor={`${id}-password`}>{t('password.label')}</label>
            <input
              id={`${id}-password`}
              className="input"
              type={visible ? 'text' : 'password'}
              autoComplete="off"
              value={password}
              aria-invalid={error === 'password.wrong'}
              aria-describedby={`${id}-private`}
              onChange={(event) => setPassword(event.currentTarget.value)}
            />
          </div>
          <label className="check">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.currentTarget.checked)} />
            {t('password.show')}
          </label>
        </>
      )}
      <p id={`${id}-private`} className="muted">
        {t('certificate.private')}
      </p>
      {error && <Notice tone="error">{t(error)}</Notice>}
      {busy && <Progress label={t('certificate.opening')} onCancel={() => abort.current?.abort()} />}
      {source && !info && !busy && (
        <button type="submit" className="button">
          {t('certificate.open')}
        </button>
      )}
      {info && (
        <Notice tone={info.until < now || info.from > now ? 'warn' : 'ok'} live>
          <p>{t('certificate.found', { holder: info.holder, issuer: info.issuer })}</p>
          <p>
            {info.until < now
              ? t('certificate.expired', { date: date(info.until) })
              : info.from > now
                ? t('certificate.early', { date: date(info.from) })
                : t('certificate.until', { date: date(info.until) })}
          </p>
        </Notice>
      )}
    </form>
  );
}
