import type { ReactNode } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Steps } from '../../components/ui/Steps';

interface Props {
  title: string;
  file: PdfFile;
  children?: ReactNode;
  onBack?: () => void;
}

/** Step 3 of the path: which tool, which file, and what to know before changing it. */
export function ToolHead({ title, file, children, onBack }: Props) {
  const { t, go } = useApp();
  return (
    <>
      <Steps current={3} onBack={onBack ?? (() => go('home'))} />
      <div className="stack screen-head">
        <Heading>{title}</Heading>
        <p className="with-icon muted file-line">
          <Icon name="file" />
          {t.plural('file.summary', file.pages, { name: file.name })}
        </p>
        {children}
        {file.signed && <Notice tone="warn">{t('file.signed')}</Notice>}
      </div>
    </>
  );
}
