import { useApp } from '../../app-context';
import { Icon } from './Icon';

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const { t } = useApp();
  if (total < 2) return null;
  return (
    <div className="pager" role="group" aria-label={t('page.choose')}>
      <button
        type="button"
        className="button icon-button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        aria-label={t('page.previous')}
      >
        <Icon name="left" />
      </button>
      <span aria-live="polite">{t('page.of', { page: page + 1, total })}</span>
      <button
        type="button"
        className="button icon-button"
        disabled={page === total - 1}
        onClick={() => onPage(page + 1)}
        aria-label={t('page.next')}
      >
        <Icon name="right" />
      </button>
    </div>
  );
}
