import { useApp, type PdfFile } from '../app-context';
import { Heading } from '../components/ui/Heading';
import { Icon } from '../components/ui/Icon';
import { Notice } from '../components/ui/Notice';
import { Steps } from '../components/ui/Steps';
import { ActionList } from '../features/flow/ActionList';
import { PDF_TOOLS } from '../routes';

export function Choose({ file }: { file: PdfFile }) {
  const { t, go } = useApp();
  return (
    <>
      <Steps current={2} onBack={() => go('home', null)} />
      <div className="stack screen-head">
        <Heading>{t('choose.title')}</Heading>
        <p className="with-icon muted file-line">
          <Icon name="file" />
          {t.plural('file.summary', file.pages, { name: file.name })}
        </p>
        {file.signed && <Notice tone="warn">{t('file.signed')}</Notice>}
      </div>
      <div id="tools">
        <ActionList tools={PDF_TOOLS} />
      </div>
    </>
  );
}
