import { useState, type ReactNode } from 'react';
import { useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Steps } from '../../components/ui/Steps';
import { formatSize } from '../../i18n';
import { download } from '../../lib/files';

interface Props {
  name: string;
  bytes: Uint8Array;
  type?: string;
  /** "Download the signed PDF" rather than a bare "Download". */
  downloadLabel: string;
  /** What "Do something else" continues with, when it is a PDF. */
  next?: PdfFile;
  nextLabel?: string;
  anotherLabel?: string;
  details?: string;
  notes?: ReactNode;
  onBack: () => void;
}

export function Result({
  name,
  bytes,
  type = 'application/pdf',
  downloadLabel,
  next,
  nextLabel,
  anotherLabel,
  details,
  notes,
  onBack,
}: Props) {
  const { t, locale, setUnsaved, go } = useApp();
  const [saved, setSaved] = useState(false);
  useUnsaved(!saved);

  function leave(file: PdfFile | null) {
    // The result is carried over, so nothing is lost when continuing with it.
    if (file) setUnsaved(false);
    go('home', file);
  }

  return (
    <>
      <Steps current={4} onBack={onBack} />
      <div className="stack">
        <div className="with-icon">
          <span className="result-mark">
            <Icon name="check" size={36} />
          </span>
          <Heading>{t('result.title')}</Heading>
        </div>
        <div className="result-file">
          <Icon name="file" size={36} />
          <div>
            <strong>{name}</strong>
            <span className="muted">{details ?? formatSize(bytes.length, locale)}</span>
          </div>
        </div>
        {notes}
        {next?.wasProtected && <Notice tone="warn">{t('result.unprotected')}</Notice>}
        <button
          type="button"
          className="button button-main button-big"
          onClick={() => {
            download(bytes, name, type);
            setSaved(true);
          }}
        >
          <Icon name="download" />
          {downloadLabel}
        </button>
        <p role="status">{saved && t('result.saved')}</p>
        <p className="muted">{t('result.original')}</p>
        <div className="row">
          {next && (
            <button type="button" className="button" onClick={() => leave(next)}>
              {nextLabel ?? t('result.next')}
            </button>
          )}
          <button type="button" className="button" onClick={() => leave(null)}>
            {anotherLabel ?? t('result.another')}
          </button>
        </div>
      </div>
    </>
  );
}
