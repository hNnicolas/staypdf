import { useApp } from '../../app-context';
import { links, site } from '../../config/site';
import { PageLink } from './PageLink';

export function Footer() {
  const { t } = useApp();
  return (
    <footer className="foot">
      <nav className="wrap" aria-label={t('nav.footer')}>
        <ul>
          <li>
            <PageLink to="privacy">{t('nav.privacy')}</PageLink>
          </li>
          <li>
            <PageLink to="legal">{t('nav.legal')}</PageLink>
          </li>
          <li>
            <a href={site.repository}>{t('nav.source')}</a>
          </li>
          <li>
            <a href={links.issues}>{t('nav.report')}</a>
          </li>
          <li>
            <a href={links.license}>{t('nav.license')}</a>
          </li>
          <li>
            <a href={links.changelog}>{t('nav.version', { version: __VERSION__ })}</a>
          </li>
        </ul>
      </nav>
    </footer>
  );
}
