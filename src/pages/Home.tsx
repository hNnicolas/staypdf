import { useApp } from '../app-context';
import { Offline } from '../components/layout/Offline';
import { PageLink } from '../components/layout/PageLink';
import { Heading } from '../components/ui/Heading';
import { HeroArt } from '../components/ui/HeroArt';
import { GitHubMark, Icon } from '../components/ui/Icon';
import { links, site } from '../config/site';
import { ActionList } from '../features/flow/ActionList';
import { FileDrop } from '../features/flow/FileDrop';
import { TOOLS } from '../routes';

const PROMISES = ['sent', 'original', 'check'] as const;

export function Home() {
  const { t, go } = useApp();
  return (
    <>
      <div className="wrap hero">
        <div className="stack">
          <Heading>{t('home.title')}</Heading>
          <p className="lead">{t('home.lead')}</p>
          <FileDrop onFile={(file) => go('home', file)} />
          <PageLink to="scan" className="button">
            <Icon name="camera" />
            {t('home.scan')}
          </PageLink>
        </div>
        <HeroArt />
      </div>

      <section className="section" id="tools" aria-labelledby="tools-title">
        <div className="wrap">
          <h2 id="tools-title">{t('home.tools')}</h2>
          <ActionList tools={TOOLS} />
        </div>
      </section>

      <section className="band" aria-labelledby="project-title">
        <div className="wrap">
          <span className="band-icon">
            <GitHubMark size={56} />
          </span>
          <div className="band-text">
            <h2 id="project-title">{t('project.title')}</h2>
            <p>{t('project.text')}</p>
          </div>
          <div className="row">
            <a className="button button-main" href={links.download}>
              <Icon name="download" />
              {t('project.download')}
            </a>
            <a className="button" href={site.repository}>
              {t('project.view')}
            </a>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="local-title">
        <div className="wrap">
          <h2 id="local-title">{t('home.localTitle')}</h2>
          <div className="promises">
            {PROMISES.map((id) => (
              <div key={id}>
                <h3>{t(`home.${id}Title`)}</h3>
                <p>{t(`home.${id}Text`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Offline />
    </>
  );
}
