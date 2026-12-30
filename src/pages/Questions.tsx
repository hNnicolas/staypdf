import { useApp } from '../app-context';
import { Heading } from '../components/ui/Heading';
import { links } from '../config/site';
import { FAQ } from './faq';

export function Questions() {
  const { t } = useApp();
  return (
    <div className="prose narrow">
      <Heading>{t('questions.title')}</Heading>
      {FAQ.map((id) => (
        <section key={id}>
          <h2>{t(`faq.${id}.q`)}</h2>
          <p>{t(`faq.${id}.a`)}</p>
        </section>
      ))}
      <section>
        <h2>{t('questions.other')}</h2>
        <p>{t('questions.otherText')}</p>
        <p>
          <a href={links.issues}>{t('nav.report')}</a>
        </p>
      </section>
    </div>
  );
}
