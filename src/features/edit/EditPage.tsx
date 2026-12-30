import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useApp } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { useWidth } from '../../components/ui/PageCanvas';
import type { EditLine, LineEdit } from '../../lib/pdf/engine-types';
import { lineAt, runsLonger } from './lines';
import type { OpenEditor } from './useEditor';

export interface Draft {
  line: EditLine;
  text: string;
}

interface Props {
  editor: OpenEditor;
  page: number;
  /** Changes on this page, including the text being typed. */
  edits: LineEdit[];
  original: boolean;
  zoom: number;
  draft: Draft | null;
  onOpen: (line: EditLine) => void;
  onDraft: (text: string) => void;
  onValidate: () => void;
  onCancel: () => void;
}

export function EditPage({ editor, page, edits, original, zoom, draft, onOpen, onDraft, onValidate, onCancel }: Props) {
  const { t } = useApp();
  const { engine, view, fonts } = editor;
  const info = view.pages[page];
  const [box, width] = useWidth<HTMLDivElement>();
  const [image, setImage] = useState<{ page: number; url: string } | null>(null);
  const wanted = JSON.stringify(original ? [] : edits);

  useEffect(() => {
    if (!info || width === 0) return;
    let alive = true;
    const density = Math.min(devicePixelRatio || 1, 2);
    const dpi = Math.min(220, Math.max(72, (width / info.width_pt) * 72 * density));
    const timer = setTimeout(() => {
      engine.preview(page, JSON.parse(wanted) as LineEdit[], dpi).then(
        (png) => {
          if (alive) setImage({ page, url: URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' })) });
        },
        () => {
          // The previous image stays; saving reports real problems.
        },
      );
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [engine, info, page, wanted, width]);

  useEffect(() => () => URL.revokeObjectURL(image?.url ?? ''), [image]);

  if (!info) return null;
  const scale = width / info.width_pt;
  const changed = new Set(edits.map((edit) => edit.line_id));

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (!info) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const reach = matchMedia('(pointer: coarse)').matches ? 22 : 6;
    const line = lineAt(
      info.lines,
      (event.clientX - rect.left) / scale,
      (event.clientY - rect.top) / scale,
      reach / scale,
    );
    if (line) onOpen(line);
  }

  return (
    <div className="page-scroll">
      <div
        className="page"
        ref={box}
        style={{ aspectRatio: `${info.width_pt} / ${info.height_pt}`, width: `${zoom * 100}%` }}
      >
        {image?.page === page ? (
          <img src={image.url} alt={t('page.image', { page: page + 1 })} draggable={false} />
        ) : (
          <div className="page-loading" role="img" aria-label={t('page.image', { page: page + 1 })} />
        )}
        {width > 0 && !original && (
          // Pointer shortcut: the list of lines is the same control for keyboards and screen readers.
          <div className="overlay" aria-hidden="true" onClick={onClick}>
            {info.lines.map((line) => (
              <div
                key={line.id}
                className="text-line"
                data-state={draft?.line.id === line.id ? 'active' : changed.has(line.id) ? 'changed' : undefined}
                style={{
                  left: line.bbox.x0 * scale,
                  top: line.bbox.y0 * scale,
                  width: (line.bbox.x1 - line.bbox.x0) * scale,
                  height: (line.bbox.y1 - line.bbox.y0) * scale,
                }}
              />
            ))}
          </div>
        )}
        {draft && width > 0 && (
          <LineEditor
            key={draft.line.id}
            draft={draft}
            font={fonts[draft.line.run_fonts[0] ?? -1]}
            place={{
              // Under the line, or above it in the lower half of the page.
              ...(draft.line.bbox.y1 > info.height_pt / 2
                ? { bottom: (info.height_pt - draft.line.bbox.y0) * scale + 8 }
                : { top: draft.line.bbox.y1 * scale + 8 }),
            }}
            onText={onDraft}
            onValidate={onValidate}
            onCancel={onCancel}
          />
        )}
      </div>
    </div>
  );
}

interface LineEditorProps {
  draft: Draft;
  font: string | undefined;
  place: { top?: number; bottom?: number };
  onText: (text: string) => void;
  onValidate: () => void;
  onCancel: () => void;
}

function LineEditor({ draft: { line, text }, font, place, onText, onValidate, onCancel }: LineEditorProps) {
  const { t } = useApp();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const run = line.runs[0];
  const longer = runsLonger(line, text, font);
  useLayoutEffect(() => {
    // On a zoomed page, stay inside the visible part.
    const visible = form.current?.closest('.page-scroll');
    if (form.current && visible) {
      form.current.style.left = `${visible.scrollLeft + 8}px`;
      form.current.style.width = `${Math.min(576, visible.clientWidth - 16)}px`;
    }
    input.current?.focus();
  }, []);
  return (
    <form
      ref={form}
      className="line-editor"
      style={place}
      onSubmit={(event) => {
        event.preventDefault();
        onValidate();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
    >
      <div className="field">
        <label htmlFor={id}>{t('edit.newText')}</label>
        <input
          ref={input}
          id={id}
          className="input"
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          style={{
            fontFamily: font ? `${font}, var(--font)` : undefined,
            fontWeight: run?.bold ? 700 : undefined,
            fontStyle: run?.italic ? 'italic' : undefined,
          }}
          aria-describedby={`${id}-longer`}
          onChange={(event) => onText(event.currentTarget.value)}
        />
      </div>
      <p id={`${id}-longer`} role="status">
        {longer && t('edit.longer')}
      </p>
      <div className="row">
        <button type="submit" className="button button-main">
          <Icon name="check" />
          {t('edit.validate')}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          {t('edit.cancel')}
        </button>
      </div>
    </form>
  );
}
