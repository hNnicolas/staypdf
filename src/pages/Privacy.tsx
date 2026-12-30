import { useApp } from '../app-context';
import { Updated } from '../components/layout/Updated';
import { Heading } from '../components/ui/Heading';
import { site } from '../config/site';

const SECTIONS = ['files', 'device', 'host', 'none', 'links', 'rights', 'verify'] as const;

export function Privacy() {
  const { t } = useApp();
  return (
    <div className="prose narrow">
      <Heading>{t('privacy.title')}</Heading>
      <p className="lead">{t('privacy.summary')}</p>
      <Updated />
      <nav aria-label={t('page.contents')}>
        <h2>{t('page.contents')}</h2>
        <ul>
          {SECTIONS.map((id) => (
            <li key={id}>
              <a href={`#${id}`}>{t(`privacy.${id}.title`)}</a>
            </li>
          ))}
        </ul>
      </nav>
      {SECTIONS.map((id) => (
        <section key={id} id={id}>
          <h2>{t(`privacy.${id}.title`)}</h2>
          <p>{t(`privacy.${id}.text`, { host: site.host.name })}</p>
        </section>
      ))}
      <p>
        {t('privacy.contact')} <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
      </p>
      <p>
        <a href="https://vercel.com/legal/privacy-policy">{t('privacy.hostPolicy', { host: site.host.name })}</a>
      </p>
    </div>
  );
}
