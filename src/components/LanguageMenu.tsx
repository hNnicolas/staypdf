import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { LANG_TAGS, LOCALE_NAMES, LOCALES, type Locale, type Translate } from '../i18n';
import { Icon } from './Icon';

interface Props {
  current: Locale;
  t: Translate;
  href: (locale: Locale) => string;
  onPick: (locale: Locale, event: MouseEvent<HTMLAnchorElement>) => void;
}

export function LanguageMenu({ current, t, href, onPick }: Props) {
  const details = useRef<HTMLDetailsElement>(null);

  const close = (focusSummary: boolean) => {
    const el = details.current;
    if (!el?.open) return;
    el.open = false;
    if (focusSummary) el.querySelector('summary')?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close(true);
  };

  return (
    <nav aria-label={t('app.language')} className="langs">
      <details
        ref={details}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close(false);
        }}
      >
        <summary>
          <Icon name="globe" size={20} />
          <span>{t('app.languageCurrent', { name: LOCALE_NAMES[current] })}</span>
          <Icon name="chevron" size={16} />
        </summary>
        <ul>
          {LOCALES.map((locale) => (
            <li key={locale}>
              <a
                href={href(locale)}
                hrefLang={LANG_TAGS[locale]}
                lang={LANG_TAGS[locale]}
                aria-current={locale === current ? 'true' : undefined}
                onClick={(event) => {
                  close(false);
                  onPick(locale, event);
                }}
              >
                {LOCALE_NAMES[locale]}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
