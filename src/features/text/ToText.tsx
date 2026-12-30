import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useId, useRef, useState } from 'react';
import { useApp, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { usePdfView } from '../../components/ui/usePdfView';
import { download, outputName } from '../../lib/files';
import { pageText } from '../../lib/pdf/text';
import { ToolHead } from '../flow/ToolHead';

export default function ToText({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const view = usePdfView(file.bytes);
  return (
    <>
      <ToolHead title={t('start.to-text.title')} file={file} />
      {view.status === 'loading' && <Progress />}
      {view.status === 'error' && <Notice tone="error">{t('file.unreadable')}</Notice>}
      {view.status === 'ready' && <Text doc={view.doc} name={outputName(file.name, '', 'txt')} />}
    </>
  );
}

function Text({ doc, name }: { doc: PDFDocumentProxy; name: string }) {
  const { t, go } = useApp();
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState<'result.saved' | 'text.copied' | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const found: string[] = [];
      for (let number = 1; number <= doc.numPages; number++) {
        found.push(await pageText(await doc.getPage(number)));
        if (!alive) return;
        // One update per page would slow long documents down.
        if (number % 10 === 0 || number === doc.numPages) setPages([...found]);
      }
    })().catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [doc]);

  if (failed) return <Notice tone="error">{t('error.generic')}</Notice>;
  if (pages.length < doc.numPages) {
    return <Progress label={t('text.working')} done={pages.length} total={doc.numPages} onCancel={() => go('home')} />;
  }

  const text = pages.filter(Boolean).join('\n\n');
  const empty = pages.flatMap((page, i) => (page ? [] : [i + 1]));
  if (text === '') {
    return (
      <Notice tone="warn" live>
        {t('text.none')}
      </Notice>
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('text.copied');
    } catch {
      // Refused by the browser: the text is selected, ready to be copied by hand.
      area.current?.select();
    }
  }

  return (
    <div className="stack wide">
      {empty.length > 0 && <Notice tone="warn">{t('text.empty', { pages: empty.join(', ') })}</Notice>}
      <div className="field">
        <label htmlFor={id}>{t('text.label')}</label>
        <textarea ref={area} id={id} className="input text-area" readOnly rows={14} value={text} />
      </div>
      <div className="row">
        <button
          type="button"
          className="button button-main"
          onClick={() => {
            download(new TextEncoder().encode(text), name, 'text/plain');
            setMessage('result.saved');
          }}
        >
          <Icon name="download" />
          {t('text.download')}
        </button>
        <button type="button" className="button" onClick={() => void copy()}>
          <Icon name="copy" />
          {t('text.copy')}
        </button>
      </div>
      <p role="status">{message && t(message)}</p>
    </div>
  );
}
