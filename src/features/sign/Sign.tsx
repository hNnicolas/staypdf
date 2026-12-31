import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useId, useRef, useState, type MouseEvent } from 'react';
import { useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { MovableBox } from '../../components/ui/MovableBox';
import { Notice } from '../../components/ui/Notice';
import { PageCanvas, type PageGeometry } from '../../components/ui/PageCanvas';
import { Pager } from '../../components/ui/Pager';
import { Progress } from '../../components/ui/Progress';
import { usePdfView } from '../../components/ui/usePdfView';
import { LOCALES, type Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { clampBox, toPlacement, type Box, type Size } from '../../lib/pdf/geometry';
import { runJob } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { SignatureHelp } from './SignatureHelp';
import { drawText, rememberedInk, type Ink } from './ink';
import { SignaturePad } from './SignaturePad';
import { SignerChoice, type SignerState } from './SignerChoice';

interface Item extends Box {
  key: number;
  ink: Ink;
  label: string;
}

async function pageSize(doc: PDFDocumentProxy, index: number): Promise<Size> {
  const { width, height } = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
  return { width, height };
}

export default function Sign({ file }: { file: PdfFile }) {
  const { t, locale } = useApp();
  const id = useId();
  const view = usePdfView(file.bytes);
  const [remembered] = useState(rememberedInk);
  const [ink, setInk] = useState(remembered);
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [fresh, setFresh] = useState(0);
  const [geometry, setGeometry] = useState<PageGeometry | null>(null);
  const [signer, setSigner] = useState<SignerState>({ kind: 'none' });
  const nextKey = useRef(1);
  useUnsaved((items.length > 0 || Boolean(signer.signer)) && !result);

  function add(what: Ink, label: string, width: number, at?: { x: number; y: number }) {
    if (!geometry) return;
    const g = geometry;
    const w = Math.min(width, g.width * 0.8);
    const h = w / what.ratio;
    // From the keyboard, each new item goes a little lower so they do not hide each other.
    const count = items.filter((item) => item.page === page).length;
    const center = at ?? { x: g.width / 2, y: g.height * 0.7 + (count % 5) * 26 };
    const box = clampBox({ page, width: w, height: h, x: center.x - w / 2, y: center.y - h / 2 }, g);
    const key = nextKey.current++;
    setItems((all) => [...all, { ...box, key, ink: what, label }]);
    setFresh(at ? 0 : key);
    setError(null);
  }

  function addSignature(at?: { x: number; y: number }) {
    if (ink) add(ink, t('sign.item'), Math.min((geometry?.width ?? 500) * 0.35, 200), at);
    else setError('sign.first');
  }

  async function addText(value: string) {
    if (!value) return;
    const drawn = await drawText(value);
    // 56 px of drawing for 12 pt on paper.
    add(drawn, value, (drawn.ratio * 76 * 12) / 56);
  }

  async function copyEverywhere(item: Item, doc: PDFDocumentProxy) {
    const copies: Item[] = [];
    for (let i = 0; i < doc.numPages; i++) {
      if (i === item.page) continue;
      copies.push({ ...clampBox({ ...item, page: i }, await pageSize(doc, i)), key: nextKey.current++ });
    }
    setItems((all) => [...all, ...copies]);
  }

  async function save(doc: PDFDocumentProxy) {
    if (signer.kind === 'none' && items.length === 0) {
      setError('sign.nothing');
      return;
    }
    if (signer.kind !== 'none' && !signer.signer) {
      setError(signer.kind === 'file' ? 'certificate.missing' : 'certificate.nameMissing');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const stamps = [];
      for (const item of items) {
        const viewport = (await doc.getPage(item.page + 1)).getViewport({ scale: 1 });
        const placement = toPlacement(item, (x, y) => viewport.convertToPdfPoint(x, y) as [number, number]);
        stamps.push({ ...placement, png: item.ink.png });
      }
      setResult(await runJob('sign', { bytes: file.bytes, stamps, signer: signer.signer }));
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const name = outputName(file.name, t('sign.suffix'));
    return (
      <Result
        name={name}
        bytes={result}
        downloadLabel={t('sign.download')}
        next={{ ...file, name, bytes: result, signed: file.signed || signer.kind !== 'none' }}
        notes={
          <Notice>
            {signer.kind === 'none'
              ? t('sign.legal')
              : t(`certificate.${signer.kind}Note`, { holder: signer.holder ?? '' })}
          </Notice>
        }
        onBack={() => {
          setResult(null);
          // The certificate has to be opened again.
          if (signer.kind === 'file') setSigner({ kind: 'file' });
        }}
      />
    );
  }

  const change = (key: number, box: Box) =>
    setItems((all) => all.map((item) => (item.key === key ? { ...item, ...box } : item)));
  const remove = (key: number) => setItems((all) => all.filter((item) => item.key !== key));

  return (
    <>
      <ToolHead title={t('sign.title')} file={file} />
      <div className="workspace">
        <section className="workspace-side stack" aria-label={t('sign.make')}>
          <SignaturePad ink={ink} remembered={remembered} onChange={setInk} />
          <button
            type="button"
            className="button button-main"
            disabled={!ink || !geometry}
            onClick={() => addSignature()}
          >
            <Icon name="plus" />
            {t('sign.place')}
          </button>
          <button
            type="button"
            className="button"
            disabled={!geometry}
            onClick={() => void addText(new Intl.DateTimeFormat(LOCALES[locale].tag).format(new Date()))}
          >
            <Icon name="calendar" />
            {t('sign.addDate')}
          </button>
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault();
              void addText(text.trim());
              setText('');
            }}
          >
            <label htmlFor={`${id}-text`}>{t('sign.text')}</label>
            <input
              id={`${id}-text`}
              className="input"
              type="text"
              maxLength={80}
              value={text}
              onChange={(event) => setText(event.currentTarget.value)}
            />
            <button type="submit" className="button" disabled={!text.trim() || !geometry}>
              <Icon name="type" />
              {t('sign.addText')}
            </button>
          </form>
          {signer.kind === 'none' && <Notice>{t('sign.legal')}</Notice>}
          <SignatureHelp />
        </section>

        <section className="workspace-page" aria-label={t('page.preview')}>
          {view.status === 'loading' && <Progress />}
          {view.status === 'error' && <Notice tone="error">{t('file.unreadable')}</Notice>}
          {view.status === 'ready' && (
            <>
              <Pager page={page} total={view.doc.numPages} onPage={setPage} />
              <p id={`${id}-help`} className="muted">
                {t('sign.moveHelp')}
              </p>
              <PageCanvas
                doc={view.doc}
                index={page}
                label={t('page.image', { page: page + 1 })}
                onGeometry={setGeometry}
              >
                {(g) => (
                  <div
                    className={ink ? 'overlay overlay-tap overlay-open' : 'overlay overlay-open'}
                    onClick={(event: MouseEvent<HTMLDivElement>) => {
                      if (event.target !== event.currentTarget) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      addSignature({
                        x: (event.clientX - rect.left) / g.scale,
                        y: (event.clientY - rect.top) / g.scale,
                      });
                    }}
                  >
                    {items
                      .filter((item) => item.page === page)
                      .map((item) => (
                        <MovableBox
                          key={item.key}
                          box={item}
                          geometry={g}
                          keepRatio
                          label={t('sign.placed', { label: item.label, page: item.page + 1 })}
                          describedBy={`${id}-help`}
                          focusOnMount={item.key === fresh}
                          onChange={(box) => change(item.key, box)}
                          onRemove={() => remove(item.key)}
                        >
                          <img src={item.ink.url} alt="" draggable={false} />
                        </MovableBox>
                      ))}
                  </div>
                )}
              </PageCanvas>
              {items.length > 0 && (
                <ul className="placed" aria-label={t('sign.list')}>
                  {items.map((item) => {
                    const label = t('sign.placed', { label: item.label, page: item.page + 1 });
                    return (
                      <li key={item.key}>
                        <span>{label}</span>
                        <span className="row">
                          {view.doc.numPages > 1 && (
                            <button
                              type="button"
                              className="button button-quiet"
                              aria-label={`${t('sign.everyPage')} (${label})`}
                              onClick={() => void copyEverywhere(item, view.doc)}
                            >
                              {t('sign.everyPage')}
                            </button>
                          )}
                          <button
                            type="button"
                            className="button button-quiet"
                            aria-label={`${t('sign.remove')} (${label})`}
                            onClick={() => remove(item.key)}
                          >
                            <Icon name="trash" />
                            {t('sign.remove')}
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <SignerChoice
                value={signer}
                signedBefore={file.signed}
                onChange={(value) => {
                  setSigner(value);
                  setError(null);
                }}
              />
              {error && <Notice tone="error">{t(error)}</Notice>}
              {busy ? (
                <Progress label={t('sign.saving')} />
              ) : (
                <button type="button" className="button button-main button-big" onClick={() => void save(view.doc)}>
                  <Icon name="check" />
                  {t('sign.create')}
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
