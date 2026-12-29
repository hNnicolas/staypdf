import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AppContext, type AppState, type PdfFile } from './components/context';
import { Icon } from './components/Icon';
import { LANG_TAGS, loadCatalog, translator, type Locale } from './i18n';
import { LanguageMenu } from './components/LanguageMenu';
import { Offline } from './components/Offline';
import { requestHeadingFocus, takeHeadingFocus } from './focus';
import { parsePath, pathFor, seoKeys, TOOLS, type Route, type ToolId } from './routes';

const screens: Record<ToolId, ReturnType<typeof lazy>> = {
  edit: lazy(() => import('./tools/Edit')),
  sign: lazy(() => import('./tools/Sign')),
  compress: lazy(() => import('./tools/Compress')),
  merge: lazy(() => import('./tools/Merge')),
  organize: lazy(() => import('./tools/Organize')),
  redact: lazy(() => import('./tools/Redact')),
  protect: lazy(() => import('./tools/Protect')),
};

const SOURCE_URL = 'https://github.com/hNnicolas/staypdf';

const withCatalog = (locale: Locale) =>
  loadCatalog(locale).catch(() => {
    // Offline and never fetched: the screen falls back to English rather than not changing.
  });

function setMeta(selector: string, attribute: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value);
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parsePath(location.pathname));
  const [file, setFile] = useState<PdfFile | null>(null);
  const firstRender = useRef(true);
  const t = useMemo(() => translator(route.locale), [route.locale]);

  const navigate = useCallback((next: Route) => {
    const path = pathFor(next.locale, next.tool);
    void withCatalog(next.locale).then(() => {
      if (path !== location.pathname) history.pushState(null, '', path);
      setRoute(next);
    });
  }, []);

  useEffect(() => {
    const onPop = () => {
      const next = parsePath(location.pathname);
      void withCatalog(next.locale).then(() => setRoute(next));
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const { title, description } = seoKeys(route.tool);
    document.documentElement.lang = LANG_TAGS[route.locale];
    if (__DESKTOP__) localStorage.setItem('locale', route.locale);
    document.title = t(title);
    setMeta('meta[name="description"]', 'content', t(description));
    setMeta('link[rel="canonical"]', 'href', new URL(pathFor(route.locale, route.tool), location.origin).href);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    requestHeadingFocus();
  }, [route, t]);

  const state: AppState = useMemo(
    () => ({ locale: route.locale, t, file, setFile, go: (tool) => navigate({ locale: route.locale, tool }) }),
    [route.locale, t, file, navigate],
  );

  const link = (locale: Locale, tool: ToolId | null) => ({
    href: pathFor(locale, tool),
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      navigate({ locale, tool });
    },
  });

  const Screen = route.tool ? screens[route.tool] : null;

  return (
    <AppContext.Provider value={state}>
      <a className="skip" href="#main">
        {t('app.skip')}
      </a>
      <header className="top">
        <a className="brand" {...link(route.locale, null)}>
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span className="brand-name">StayPDF</span>
        </a>
        <LanguageMenu
          current={route.locale}
          t={t}
          href={(locale) => pathFor(locale, route.tool)}
          onPick={(locale, event) => link(locale, route.tool).onClick(event)}
        />
      </header>
      <main id="main" tabIndex={-1}>
        {Screen ? (
          <Suspense
            fallback={
              <p className="loading" role="status">
                {t('progress.working')}
              </p>
            }
          >
            <Screen />
          </Suspense>
        ) : (
          home()
        )}
      </main>
      <footer className="foot">
        <p>{t('footer.privacy')}</p>
        <p>
          <a href={SOURCE_URL} rel="noopener">
            {t('footer.source')}
          </a>{' '}
          ·{' '}
          <a href={`${SOURCE_URL}/blob/main/THIRD_PARTY_NOTICES.md`} rel="noopener">
            {t('footer.licenses')}
          </a>
        </p>
        <p className="foot-credit">{t('footer.credit')}</p>
      </footer>
    </AppContext.Provider>
  );

  function home() {
    const makeLink = link;
    return (
      <>
        <section className="hero" aria-labelledby="home-title">
          <h1 id="home-title" tabIndex={-1} ref={takeHeadingFocus}>
            {t('home.title')}
          </h1>
          <p className="lead">{t('home.lead')}</p>
          <p className="tagline">{t('app.tagline')}</p>
        </section>
        <section aria-labelledby="tools-title">
          <h2 id="tools-title">{t('home.toolsHeading')}</h2>
          <ul className="tools">
            {TOOLS.map((id) => (
              <li key={id} className={id === 'edit' ? 'tool tool-main' : 'tool'}>
                <a {...makeLink(route.locale, id)}>
                  <Icon name={id} size={id === 'edit' ? 32 : 26} />
                  <span className="tool-name">{t(`tool.${id}.name`)}</span>
                  <span className="tool-short">{t(`tool.${id}.short`)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="promise" aria-labelledby="promise-title">
          <h2 id="promise-title">{t('home.promiseHeading')}</h2>
          <ol>
            <li>{t('home.promise1')}</li>
            <li>{t('home.promise2')}</li>
            <li>{t('home.promise3')}</li>
          </ol>
          <p>
            {t('home.openSource')}{' '}
            <a href={SOURCE_URL} rel="noopener">
              {t('home.viewCode')}
            </a>
          </p>
        </section>
        {!__DESKTOP__ && <Offline />}
      </>
    );
  }
}
