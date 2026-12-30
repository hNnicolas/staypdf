import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { AppContext, type AppState, type PdfFile } from './app-context';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { Progress } from './components/ui/Progress';
import { Images } from './features/images/Images';
import { Office } from './features/office/Office';
import { Scan } from './features/scan/Scan';
import { LOCALES, loadCatalog, translator, type Locale } from './i18n';
import { Choose } from './pages/Choose';
import { Home } from './pages/Home';
import { Legal } from './pages/Legal';
import { NotFound } from './pages/NotFound';
import { Privacy } from './pages/Privacy';
import { Questions } from './pages/Questions';
import { ToolStart } from './pages/ToolStart';
import { isPdfTool, parsePath, pathFor, type PageId, type PdfToolId, type Route } from './routes';

const TOOL_SCREENS: Record<PdfToolId, ComponentType<{ file: PdfFile }>> = {
  edit: lazy(() => import('./features/edit/Edit')),
  fill: lazy(() => import('./features/fill/Fill')),
  sign: lazy(() => import('./features/sign/Sign')),
  organize: lazy(() => import('./features/organize/Organize')),
  compress: lazy(() => import('./features/compress/Compress')),
  convert: lazy(() => import('./features/convert/Convert')),
  'to-images': lazy(() => import('./features/images/ToImages')),
  'to-text': lazy(() => import('./features/text/ToText')),
  crop: lazy(() => import('./features/crop/Crop')),
};

function Screen({ page, file }: { page: PageId; file: PdfFile | null }) {
  if (isPdfTool(page)) {
    if (!file) return <ToolStart key={page} tool={page} />;
    const Tool = TOOL_SCREENS[page];
    return <Tool key={`${page}-${file.id}-${file.name}`} file={file} />;
  }
  switch (page) {
    case 'home':
      return file ? <Choose file={file} /> : <Home />;
    case 'to-pdf':
      return <Office />;
    case 'scan':
      return <Scan />;
    case 'images':
      return <Images />;
    case 'questions':
      return <Questions />;
    case 'privacy':
      return <Privacy />;
    case 'legal':
      return <Legal />;
    case 'notFound':
      return <NotFound />;
  }
}

export function App({ initial }: { initial: Route }) {
  const [route, setRoute] = useState(initial);
  const [file, setFile] = useState<PdfFile | null>(null);
  const unsaved = useRef(false);
  const current = useRef(initial);
  const { locale, page } = route;
  const t = useMemo(() => translator(locale), [locale]);

  const setUnsaved = useCallback((value: boolean) => {
    unsaved.current = value;
  }, []);

  const show = useCallback((next: Route) => {
    current.current = next;
    setRoute(next);
  }, []);

  const mayLeave = useCallback(() => !unsaved.current || window.confirm(t('leave.confirm')), [t]);

  const go = useCallback(
    (to: PageId, next?: PdfFile | null) => {
      if (!mayLeave()) return;
      unsaved.current = false;
      if (next !== undefined) setFile(next);
      const path = pathFor(locale, to);
      if (path !== location.pathname) history.pushState(null, '', path);
      show({ locale, page: to });
    },
    [locale, mayLeave, show],
  );

  /** The catalog is loaded first, so the open file and the screen are kept. */
  async function changeLocale(next: Locale) {
    if (next === locale || !mayLeave()) return;
    const path = pathFor(next, page);
    try {
      await loadCatalog(next);
    } catch {
      location.href = path;
      return;
    }
    history.pushState(null, '', path);
    show({ locale: next, page });
  }

  useEffect(() => {
    const onPopState = () => {
      const next = parsePath(location.pathname);
      if (!mayLeave()) {
        history.pushState(null, '', pathFor(current.current.locale, current.current.page));
        return;
      }
      unsaved.current = false;
      void loadCatalog(next.locale).then(() => show(next));
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsaved.current) event.preventDefault();
    };
    // A file dropped next to the drop zone must not replace the page.
    const keepPage = (event: DragEvent) => event.preventDefault();
    addEventListener('popstate', onPopState);
    addEventListener('beforeunload', onBeforeUnload);
    addEventListener('dragover', keepPage);
    addEventListener('drop', keepPage);
    return () => {
      removeEventListener('popstate', onPopState);
      removeEventListener('beforeunload', onBeforeUnload);
      removeEventListener('dragover', keepPage);
      removeEventListener('drop', keepPage);
    };
  }, [mayLeave, show]);

  useEffect(() => {
    document.documentElement.lang = LOCALES[locale].tag;
    document.title = t(`seo.${page}.title`);
  }, [locale, page, t]);

  const state = useMemo<AppState>(() => ({ locale, t, file, go, setUnsaved }), [locale, t, file, go, setUnsaved]);
  return (
    <AppContext value={state}>
      <a className="skip" href="#main">
        {t('nav.skip')}
      </a>
      <Header page={page} onLocale={(next) => void changeLocale(next)} />
      <main id="main" tabIndex={-1} className={page === 'home' && !file ? undefined : 'wrap screen'}>
        <Suspense fallback={<Progress />}>
          <Screen page={page} file={file} />
        </Suspense>
      </main>
      <Footer />
    </AppContext>
  );
}
