import { useApp } from '../../app-context';
import { site } from '../../config/site';
import { LOCALES } from '../../i18n';

export function Updated() {
  const { t, locale } = useApp();
  // Read as UTC so the day never shifts with the time zone.
  const date = new Intl.DateTimeFormat(LOCALES[locale].tag, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <p className="muted">
      {t('page.updated')} <time dateTime={site.updated}>{date.format(new Date(site.updated))}</time>
    </p>
  );
}
