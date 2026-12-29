import { useApp } from '../../app-context';
import type { Key } from '../../i18n';
import { Icon } from './Icon';

const STEPS: Key[] = ['step.file', 'step.action', 'step.tool', 'step.done'];

export function Steps({ current, onBack }: { current: 1 | 2 | 3 | 4; onBack: () => void }) {
  const { t } = useApp();
  return (
    <nav className="steps" aria-label={t('step.label', { current, total: STEPS.length })}>
      <button type="button" className="button button-quiet" onClick={onBack}>
        <Icon name="back" />
        {t('step.back')}
      </button>
      <ol>
        {STEPS.map((key, i) => (
          <li key={key} data-done={i < current} aria-current={i + 1 === current ? 'step' : undefined}>
            <span>{t(key)}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
