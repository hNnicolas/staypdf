import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { useEffect, useId, useRef, useState } from 'react';
import { newFileId, useApp, useUnsaved, type PdfFile } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { PageThumb } from '../../components/ui/PageThumb';
import { Progress } from '../../components/ui/Progress';
import type { Key } from '../../i18n';
import { outputName } from '../../lib/files';
import { runJob } from '../../lib/pdf/jobs';
import { openForView } from '../../lib/pdf/render';
import { errorKey } from '../flow/errors';
import { FileDrop } from '../flow/FileDrop';
import { Result } from '../flow/Result';
import { ToolHead } from '../flow/ToolHead';
import { moveTo, turnRight, type PageItem } from './pages';

interface Pages {
  items: PageItem[];
  /** Earlier states, for undo. */
  past: PageItem[][];
}

interface Source {
  file: PdfFile;
  doc: PDFDocumentProxy;
}

let nextKey = 1;
const pagesOf = (doc: PDFDocumentProxy, source: number): PageItem[] =>
  Array.from({ length: doc.numPages }, (_, page) => ({ key: nextKey++, source, page, turn: 0 }));

export default function Organize({ file }: { file: PdfFile }) {
  const { t } = useApp();
  const id = useId();
  const [sources, setSources] = useState<Source[]>([]);
  const [{ items, past }, setPages] = useState<Pages>({ items: [], past: [] });
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const [position, setPosition] = useState('1');
  const [dragged, setDragged] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const opened = useRef<PDFDocumentProxy[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef('');
  useUnsaved(past.length > 0 && !result);

  useEffect(() => {
    let alive = true;
    openForView(file.bytes).then(
      (doc) => {
        if (!alive) {
          void doc.loadingTask.destroy();
          return;
        }
        opened.current = [doc];
        setSources([{ file, doc }]);
        setPages({ items: pagesOf(doc, 0), past: [] });
      },
      () => alive && setError('file.unreadable'),
    );
    return () => {
      alive = false;
      opened.current.forEach((doc) => void doc.loadingTask.destroy());
      opened.current = [];
    };
  }, [file]);

  // A button that moves with its page loses the focus.
  useEffect(() => {
    if (!focusNext.current) return;
    const button = document.getElementById(focusNext.current);
    focusNext.current = '';
    if (button instanceof HTMLButtonElement && button.disabled) {
      button.parentElement?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    } else {
      button?.focus();
    }
  }, [items]);

  function change(next: PageItem[], said: string) {
    setPages({ items: next, past: [...past, items] });
    setMessage(said);
    setChecked((old) => new Set(next.filter(({ key }) => old.has(key)).map(({ key }) => key)));
  }

  function move(keys: ReadonlySet<number>, to: number) {
    const next = moveTo(items, keys, to);
    const first = next.findIndex(({ key }) => keys.has(key)) + 1;
    change(next, t('organize.moved', { page: first }));
  }

  function remove(keys: ReadonlySet<number>) {
    const next = items.filter(({ key }) => !keys.has(key));
    change(next, t.plural('organize.count', next.length));
    heading.current?.focus();
  }

  function undo() {
    const last = past.at(-1);
    if (!last) return;
    setPages({ items: last, past: past.slice(0, -1) });
    setMessage(t('organize.undone'));
  }

  async function append(added: PdfFile) {
    try {
      const doc = await openForView(added.bytes);
      const pages = pagesOf(doc, opened.current.push(doc) - 1);
      setSources((all) => [...all, { file: added, doc }]);
      setPages((old) => ({ items: [...old.items, ...pages], past: [...old.past, old.items] }));
      setMessage(t('organize.added', { name: added.name }));
    } catch {
      setError('file.unreadable');
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const pages = items.map(({ source, page, turn }) => ({ source, page, turn }));
      setResult(await runJob('organize', { sources: sources.map((source) => source.file.bytes), pages }));
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const name = outputName(file.name, t('organize.suffix'));
    const used = sources.filter((_, i) => items.some(({ source }) => source === i));
    return (
      <Result
        name={name}
        bytes={result}
        downloadLabel={t('organize.download')}
        next={{
          id: newFileId(),
          name,
          bytes: result,
          pages: items.length,
          signed: false,
          wasProtected: used.some((source) => source.file.wasProtected),
        }}
        onBack={() => setResult(null)}
      />
    );
  }

  const some = checked.size > 0;
  return (
    <>
      <ToolHead title={t('tool.organize.name')} file={file} />
      {error && <Notice tone="error">{t(error)}</Notice>}
      {sources.length === 0 && !error && <Progress />}
      {sources.length > 0 && (
        <div className="stack wide">
          <h2 ref={heading} tabIndex={-1}>
            {t.plural('organize.count', items.length)}
          </h2>
          <p className="muted">{t('organize.help')}</p>
          <div className="organize-bar" role="group" aria-label={t('organize.checked')}>
            <button
              type="button"
              className="button"
              aria-pressed={some && checked.size === items.length}
              onClick={() =>
                setChecked(checked.size === items.length ? new Set() : new Set(items.map(({ key }) => key)))
              }
            >
              <Icon name="check" />
              {t('organize.all')}
            </button>
            <button
              type="button"
              className="button"
              disabled={!some}
              onClick={() => change(turnRight(items, checked), t('organize.turned'))}
            >
              <Icon name="rotate" />
              {t('organize.turnChecked')}
            </button>
            <button type="button" className="button" disabled={!some} onClick={() => remove(checked)}>
              <Icon name="trash" />
              {t('organize.removeChecked')}
            </button>
            <button
              type="button"
              className="button"
              disabled={!some || checked.size === items.length}
              onClick={() => remove(new Set(items.filter(({ key }) => !checked.has(key)).map(({ key }) => key)))}
            >
              <Icon name="file" />
              {t('organize.keepChecked')}
            </button>
            <form
              className="row"
              onSubmit={(event) => {
                event.preventDefault();
                move(checked, Number(position) || 1);
              }}
            >
              <label htmlFor={`${id}-position`}>{t('organize.moveTo')}</label>
              <input
                id={`${id}-position`}
                className="input position"
                type="number"
                inputMode="numeric"
                min={1}
                max={items.length}
                value={position}
                onChange={(event) => setPosition(event.currentTarget.value)}
              />
              <button type="submit" className="button" disabled={!some}>
                {t('organize.move')}
              </button>
            </form>
            <button type="button" className="button" disabled={past.length === 0} onClick={undo}>
              <Icon name="undo" />
              {t('organize.undo')}
            </button>
          </div>
          <p role="status">{message}</p>
          {items.length === 0 && <Notice tone="warn">{t('organize.empty')}</Notice>}
          <ol className="scans thumbs">
            {items.map((item, i) => {
              const source = sources[item.source];
              if (!source) return null;
              const n = { page: i + 1 };
              const only = new Set([item.key]);
              return (
                <li
                  key={item.key}
                  draggable
                  className={dragged === item.key ? 'dragged' : undefined}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', String(i + 1));
                    setDragged(item.key);
                  }}
                  onDragEnd={() => setDragged(null)}
                  onDrop={() => {
                    if (dragged === null || dragged === item.key) return;
                    move(checked.has(dragged) && !checked.has(item.key) ? checked : new Set([dragged]), i + 1);
                    setDragged(null);
                  }}
                >
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={checked.has(item.key)}
                      onChange={(event) => {
                        const next = new Set(checked);
                        if (event.currentTarget.checked) next.add(item.key);
                        else next.delete(item.key);
                        setChecked(next);
                      }}
                    />
                    <strong>{t('page.image', n)}</strong>
                  </label>
                  <PageThumb
                    doc={source.doc}
                    index={item.page}
                    turn={item.turn}
                    label={t('organize.from', { name: source.file.name, page: item.page + 1 })}
                  />
                  {sources.length > 1 && (
                    <p className="muted origin">
                      {t('organize.from', { name: source.file.name, page: item.page + 1 })}
                    </p>
                  )}
                  <div className="row">
                    <button
                      id={`${id}-${item.key}-earlier`}
                      type="button"
                      className="button icon-button"
                      aria-label={t('scan.earlier', n)}
                      disabled={i === 0}
                      onClick={(event) => {
                        focusNext.current = event.currentTarget.id;
                        move(only, i);
                      }}
                    >
                      <Icon name="back" />
                    </button>
                    <button
                      id={`${id}-${item.key}-later`}
                      type="button"
                      className="button icon-button"
                      aria-label={t('scan.later', n)}
                      disabled={i === items.length - 1}
                      onClick={(event) => {
                        focusNext.current = event.currentTarget.id;
                        move(only, i + 2);
                      }}
                    >
                      <Icon name="forward" />
                    </button>
                    <button
                      type="button"
                      className="button icon-button"
                      aria-label={t('organize.turn', n)}
                      onClick={() => change(turnRight(items, only), t('organize.turned'))}
                    >
                      <Icon name="rotate" />
                    </button>
                    <button
                      type="button"
                      className="button icon-button"
                      aria-label={t('scan.remove', n)}
                      onClick={() => remove(only)}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          <section className="add-file" aria-labelledby={`${id}-add`}>
            <h2 id={`${id}-add`}>{t('organize.add')}</h2>
            <FileDrop quiet onFile={(added) => void append(added)} />
          </section>
          {busy ? (
            <Progress label={t('organize.saving')} />
          ) : (
            <button
              type="button"
              className="button button-main button-big"
              disabled={past.length === 0 || items.length === 0}
              onClick={() => void save()}
            >
              <Icon name="organize" />
              {t('organize.create')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
