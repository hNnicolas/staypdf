import { useRef, useState } from 'react';
import { useApp } from '../../app-context';
import { links, site } from '../../config/site';
import { LOCALES, LOCALE_CODES, type Locale } from '../../i18n';
import { pathFor, type PageId } from '../../routes';
import { GitHubMark, Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { PageLink } from './PageLink';
import { ThemeSelect } from './ThemeSelect';

export function Header({ page, onLocale }: { page: PageId; onLocale: (locale: Locale) => void }) {
  const { t, locale, go } = useApp();
  // Tied to the screen, so changing screen closes the menu.
  const screen = `${locale}/${page}`;
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === screen;
  const setOpen = (value: boolean) => setOpenOn(value ? screen : null);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <header className="top">
      <div className="wrap">
        <PageLink to="home" file={null} className="brand" label={t('nav.home')}>
          <Logo />
          {site.name}
        </PageLink>
        <button
          ref={toggle}
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'close' : 'menu'} />
          {t('nav.menu')}
        </button>
        <nav
          id="menu"
          className="menu"
          data-open={open}
          aria-label={t('nav.main')}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !open) return;
            setOpen(false);
            toggle.current?.focus();
          }}
        >
          <ul>
            <li>
              <a
                href={`${pathFor(locale, 'home')}#tools`}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  go('home');
                  setOpen(false);
                  // After the home page has replaced the current screen.
                  setTimeout(() => document.getElementById('tools')?.scrollIntoView());
                }}
              >
                {t('nav.tools')}
              </a>
            </li>
            <li>
              <PageLink to="questions" current={page === 'questions'}>
                {t('nav.questions')}
              </PageLink>
            </li>
            <li>
              <a href={site.repository}>
                <GitHubMark />
                GitHub
              </a>
            </li>
            {LOCALE_CODES.filter((code) => code !== locale).map((code) => (
              <li key={code}>
                <a
                  href={pathFor(code, page)}
                  hrefLang={LOCALES[code].tag}
                  lang={LOCALES[code].tag}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                    event.preventDefault();
                    onLocale(code);
                  }}
                >
                  <Icon name="globe" />
                  {LOCALES[code].name}
                </a>
              </li>
            ))}
            <li>
              <ThemeSelect />
            </li>
            <li>
              <a className="button" href={links.download}>
                <Icon name="download" />
                {t('project.download')}
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
