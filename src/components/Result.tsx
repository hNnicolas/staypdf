import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatSize } from '../i18n';
import { download } from '../lib/download';
import { TOOLS, type ToolId } from '../routes';
import { useApp, type PdfFile } from './context';
import { Icon } from './Icon';

export function Result({
  file,
  before,
  notes,
  tool,
  onReset,
}: {
  file: PdfFile;
  before?: number;
  notes?: ReactNode;
  tool: ToolId;
  onReset: () => void;
}) {
  const { t, locale, setFile, go } = useApp();
  const heading = useRef<HTMLHeadingElement>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'failed'>('idle');
  useEffect(() => heading.current?.focus(), []);
  return (
    <section className="panel result" aria-labelledby="result-title">
      <h2 id="result-title" ref={heading} tabIndex={-1}>
        {t('result.title')}
      </h2>
      <p>{t('result.saved')}</p>
      {before !== undefined && (
        <p className="result-size">
          {t('result.size', { before: formatSize(before, locale), after: formatSize(file.bytes.length, locale) })}
        </p>
      )}
      {notes}
      <button
        type="button"
        className="button button-primary button-big"
        onClick={() => {
          setSaveState('idle');
          download(file.bytes, file.name)
            .then((result) => setSaveState(result === 'saved' ? 'saved' : 'idle'))
            .catch(() => setSaveState('failed'));
        }}
      >
        {t('result.download', { name: file.name })}
      </button>
      <p role="status" className={saveState === 'failed' ? 'save-status save-failed' : 'save-status'}>
        {saveState === 'saved' && t('desktop.saved')}
        {saveState === 'failed' && t(__DESKTOP__ ? 'desktop.saveFailed' : 'error.generic')}
      </p>
      <h3>{t('result.continue')}</h3>
      <ul className="chips">
        {TOOLS.filter((id) => id !== tool && id !== 'merge').map((id) => (
          <li key={id}>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setFile(file);
                go(id);
              }}
            >
              <Icon name={id} size={18} />
              {t(`tool.${id}.name`)}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button button-quiet" onClick={onReset}>
        {t('result.again')}
      </button>
    </section>
  );
}
