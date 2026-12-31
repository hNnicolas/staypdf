import { useApp } from '../../app-context';
import { signatureService } from '../../config/site';

/** StayPDF only draws a signature: says when that is not enough, and where to go. */
export function SignatureHelp() {
  const { t, locale } = useApp();
  return (
    <details className="disclosure">
      <summary>{t('signHelp.title')}</summary>
      <div className="stack">
        <ul>
          <li>{t('signHelp.everyday')}</li>
          <li>{t('signHelp.invited')}</li>
          <li>{t('signHelp.certified')}</li>
        </ul>
        <p>{t('signHelp.service')}</p>
        <p>
          <a href={signatureService(locale)} target="_blank" rel="noreferrer">
            {t('signHelp.link')}
          </a>
        </p>
        <p className="muted">{t('signHelp.independent')}</p>
      </div>
    </details>
  );
}
