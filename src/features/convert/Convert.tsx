import { useEffect, useRef, useState } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import type { Key } from '../../i18n';
import { DOCX_TYPE, outputName } from '../../lib/files';
import { Engine } from '../../lib/pdf/engine';
import type { ConvertReport, DocxLayout } from '../../lib/pdf/engine-types';
import { runJob } from '../../lib/pdf/jobs';
import { findSidewaysPages } from '../../lib/pdf/orientation';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';

const LAYOUTS: DocxLayout[] = ['exact', 'flow'];

export default function Convert({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const [layout, setLayout] = useState<DocxLayout>('exact');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<{ docx: Uint8Array; report: ConvertReport } | null>(null);
  const engine = useRef<Engine | null>(null);
  useEffect(() => () => engine.current?.terminate(), []);

  async function start() {
    setBusy(true);
    setError(null);
    const current = new Engine();
    engine.current = current;
    try {
      const { upright } = await findSidewaysPages(file.bytes);
      const bytes =
        Object.keys(upright).length > 0
          ? await runJob('rotate', { bytes: file.bytes, rotations: upright })
          : file.bytes;
      setResult(await current.convert(bytes, layout));
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      current.terminate();
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Result
        name={outputName(file.name, '', 'docx')}
        bytes={result.docx}
        type={DOCX_TYPE}
        downloadLabel={t('convert.download')}
        next={file}
        nextLabel={t('convert.next')}
        notes={
          result.report.words === 0 ? (
            <Notice tone="warn">{t('convert.scan')}</Notice>
          ) : (
            <Notice>{t('convert.check')}</Notice>
          )
        }
        onBack={() => setResult(null)}
      />
    );
  }
  return (
    <>
      <ToolHead title={t('convert.title')} file={file} />
      {busy ? (
        <Progress label={t('convert.working')} onCancel={() => engine.current?.terminate()} />
      ) : (
        <form
          className="stack narrow"
          onSubmit={(event) => {
            event.preventDefault();
            void start();
          }}
        >
          <fieldset className="choices">
            <legend>{t('convert.layout')}</legend>
            {LAYOUTS.map((value) => (
              <label key={value} className="choice">
                <input type="radio" name="layout" checked={layout === value} onChange={() => setLayout(value)} />
                <span>
                  <strong>{t(`convert.${value}`)}</strong>
                  <span className="muted">{t(`convert.${value}Help`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {error && <Notice tone="error">{t(error)}</Notice>}
          <button type="submit" className="button button-main button-big">
            <Icon name="convert" />
            {t('convert.start')}
          </button>
        </form>
      )}
    </>
  );
}
