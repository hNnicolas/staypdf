import { useSyncExternalStore } from 'react';
import { useApp } from '../../app-context';
import type { PictureFormat } from '../../lib/images/formats';

let webp: boolean | undefined;
/** Safari reads WebP but cannot always write it. */
const canWriteWebp = () =>
  (webp ??= document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'));
const never = () => () => undefined;

interface Props<T extends PictureFormat | 'pdf'> {
  formats: readonly T[];
  value: T;
  onChange: (format: T) => void;
}

export function FormatChoice<T extends PictureFormat | 'pdf'>({ formats, value, onChange }: Props<T>) {
  const { t } = useApp();
  const writesWebp = useSyncExternalStore(never, canWriteWebp, () => false);
  return (
    <fieldset className="choices">
      <legend>{t('format.legend')}</legend>
      {formats
        .filter((format) => format !== 'webp' || writesWebp)
        .map((format) => (
          <label key={format} className="choice">
            <input type="radio" name="format" checked={value === format} onChange={() => onChange(format)} />
            <span>
              <strong>{t(`format.${format}`)}</strong>
              <span className="muted">{t(`format.${format}Help`)}</span>
            </span>
          </label>
        ))}
    </fieldset>
  );
}
