import { useApp } from '../../app-context';

interface Props {
  label?: string;
  done?: number;
  total?: number;
  onCancel?: () => void;
}

export function Progress({ label, done = 0, total = 0, onCancel }: Props) {
  const { t } = useApp();
  const text = label ?? t('progress.working');
  // Announced by steps of 25 %, not at every image.
  const step = total > 0 ? Math.floor((done / total) * 4) * 25 : null;
  return (
    <div className="progress">
      <p>{text}</p>
      <progress max={total || undefined} value={total ? done : undefined} aria-label={text} />
      <p className="visually-hidden" role="status">
        {step === null ? text : t('progress.percent', { percent: step })}
      </p>
      {onCancel && (
        <button type="button" className="button" onClick={onCancel}>
          {t('progress.cancel')}
        </button>
      )}
    </div>
  );
}
