import { useApp } from '../app-context';
import { Heading } from '../components/ui/Heading';
import { Steps } from '../components/ui/Steps';
import { FileDrop } from '../features/flow/FileDrop';
import { SignatureHelp } from '../features/sign/SignatureHelp';
import type { PdfToolId } from '../routes';

const POINTS = [1, 2, 3] as const;

/** A tool opened from its own address: it asks for the PDF, and says what it can and cannot do. */
export function ToolStart({ tool }: { tool: PdfToolId }) {
  const { t, go } = useApp();
  return (
    <>
      <Steps current={1} onBack={() => go('home')} />
      <div className="stack narrow">
        <Heading>{t(`start.${tool}.title`)}</Heading>
        <p className="lead">{t(`start.${tool}.lead`)}</p>
        <FileDrop onFile={(file) => go(tool, file)} />
        <section className="prose">
          <h2>{t('start.know')}</h2>
          <ul>
            {POINTS.map((n) => (
              <li key={n}>{t(`start.${tool}.${n}`)}</li>
            ))}
          </ul>
        </section>
        {tool === 'sign' && <SignatureHelp />}
      </div>
    </>
  );
}
