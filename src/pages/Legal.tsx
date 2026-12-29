import { useApp } from '../app-context';
import { Updated } from '../components/layout/Updated';
import { Heading } from '../components/ui/Heading';
import { links, site } from '../config/site';

export function Legal() {
  const { t } = useApp();
  const { host } = site;
  return (
    <div className="prose narrow">
      <Heading>{t('legal.title')}</Heading>
      <Updated />
      <section>
        <h2>{t('legal.publisher')}</h2>
        <dl>
          <dt>{t('legal.name')}</dt>
          <dd>{site.publisher}</dd>
          <dt>{t('legal.email')}</dt>
          <dd>
            <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </dd>
        </dl>
      </section>
      <section>
        <h2>{t('legal.host')}</h2>
        <dl>
          <dt>{t('legal.name')}</dt>
          <dd>
            <a href={host.website}>{host.name}</a>
          </dd>
          <dt>{t('legal.address')}</dt>
          <dd>{host.address}</dd>
          <dt>{t('legal.phone')}</dt>
          <dd>{host.phone}</dd>
        </dl>
      </section>
      <section>
        <h2>{t('legal.license')}</h2>
        <p>{t('legal.licenseText')}</p>
        <ul>
          <li>
            <a href={links.license}>{t('nav.license')}</a>
          </li>
          <li>
            <a href={links.notices}>{t('legal.notices')}</a>
          </li>
        </ul>
      </section>
      <section>
        <h2>{t('legal.trademarks')}</h2>
        <p>{t('legal.trademarksText')}</p>
      </section>
      <section>
        <h2>{t('legal.warranty')}</h2>
        <p>{t('legal.warrantyText')}</p>
      </section>
    </div>
  );
}
