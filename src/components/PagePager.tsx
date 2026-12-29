import { useApp } from './context';
import { Icon } from './Icon';

export function PagePager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const { t } = useApp();
  if (total < 2) return null;
  return (
    <nav className="pager" aria-label={t('edit.pageOf', { page: page + 1, total })}>
      <button
        type="button"
        className="icon-button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
        aria-label={t('edit.previous')}
      >
        <Icon name="left" size={20} />
      </button>
      <span aria-live="polite">{t('edit.pageOf', { page: page + 1, total })}</span>
      <button
        type="button"
        className="icon-button"
        disabled={page === total - 1}
        onClick={() => onPage(page + 1)}
        aria-label={t('edit.next')}
      >
        <Icon name="right" size={20} />
      </button>
    </nav>
  );
}
