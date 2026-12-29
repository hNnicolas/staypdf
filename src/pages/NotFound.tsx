import { useApp } from '../app-context';
import { PageLink } from '../components/layout/PageLink';
import { Heading } from '../components/ui/Heading';

export function NotFound() {
  const { t } = useApp();
  return (
    <div className="stack">
      <Heading>{t('notFound.title')}</Heading>
      <p>{t('notFound.text')}</p>
      <PageLink to="home" className="button button-main">
        {t('notFound.home')}
      </PageLink>
    </div>
  );
}
