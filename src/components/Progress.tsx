import { useApp } from './context';

export function Progress({
  label,
  done,
  total,
  onCancel,
}: {
  label?: string;
  done?: number;
  total?: number;
  onCancel?: () => void;
}) {
  const { t } = useApp();
  const known = total !== undefined && total > 0 && done !== undefined;
  const text = label ?? t('progress.working');
  return (
    <div className="progress" role="status" aria-live="polite">
      <p>{text}</p>
      <progress max={known ? total : undefined} value={known ? done : undefined} aria-label={text} />
      {onCancel && (
        <button type="button" className="button button-quiet" onClick={onCancel}>
          {t('progress.cancel')}
        </button>
      )}
    </div>
  );
}
