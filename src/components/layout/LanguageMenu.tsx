import { useRef } from 'react';
import { useApp } from '../../app-context';
import { LOCALES, LOCALE_CODES, type Locale } from '../../i18n';
import { pathFor, type PageId } from '../../routes';
import { Icon } from '../ui/Icon';

export function LanguageMenu({ page, onLocale }: { page: PageId; onLocale: (locale: Locale) => void }) {
  const { t, locale } = useApp();
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <details
      ref={menu}
      className="languages"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu.current?.open) return;
        event.stopPropagation();
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }}
      onBlur={(event) => {
        // Safari does not focus a clicked link: only a move to another element closes the list.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
    >
      <summary>
        <Icon name="globe" />
        <span className="visually-hidden">{t('nav.language')}</span>
        {LOCALES[locale].name}
        <Icon name="down" size={16} />
      </summary>
      <ul>
        {LOCALE_CODES.map((code) => (
          <li key={code}>
            <a
              href={pathFor(code, page)}
              hrefLang={LOCALES[code].tag}
              lang={LOCALES[code].tag}
              aria-current={code === locale ? 'true' : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                if (menu.current) menu.current.open = false;
                if (code !== locale) onLocale(code);
              }}
            >
              {LOCALES[code].name}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
