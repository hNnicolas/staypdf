import { useEffect, useState } from 'react';
import { inspectLosses, type Losses as LossInfo } from '../lib/pdf';
import { useApp, type PdfFile } from './context';
import { Notice } from './Notice';

/** Says before the work what rebuilding the file will drop. */
export function Losses({ file, signatureOnly = false }: { file: PdfFile; signatureOnly?: boolean }) {
  const { t } = useApp();
  const [losses, setLosses] = useState<LossInfo | null>(null);
  useEffect(() => {
    let alive = true;
    inspectLosses(file.bytes, file.password).then(
      (found) => alive && setLosses(found),
      () => alive && setLosses(null),
    );
    return () => {
      alive = false;
    };
  }, [file]);
  if (!losses) return null;
  const items = [
    !signatureOnly && losses.outline && t('loss.outline'),
    !signatureOnly && losses.form && t('loss.form'),
    losses.signature && t('loss.signature'),
  ].filter((item): item is string => Boolean(item));
  if (items.length === 0) return null;
  return (
    <Notice tone="warn" title={t('loss.title')}>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Notice>
  );
}
