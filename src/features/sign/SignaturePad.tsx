import '@fontsource/caveat/latin-400.css';
import '@fontsource/caveat/latin-ext-400.css';
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { useApp } from '../../app-context';
import { Icon, type IconName } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { INK, drawName, readPicture, rememberInk, trimInk, type Ink } from './ink';

type Mode = 'draw' | 'type' | 'import' | 'saved';
const MODES: { id: Exclude<Mode, 'saved'>; icon: IconName }[] = [
  { id: 'draw', icon: 'sign' },
  { id: 'type', icon: 'type' },
  { id: 'import', icon: 'image' },
];

interface Props {
  ink: Ink | null;
  /** The signature found on this device, if any. */
  remembered: Ink | null;
  onChange: (ink: Ink | null) => void;
}

export function SignaturePad({ ink, remembered, onChange }: Props) {
  const { t } = useApp();
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [saved, setSaved] = useState(remembered);
  const [mode, setMode] = useState<Mode>(remembered ? 'saved' : 'draw');
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [transparent, setTransparent] = useState(true);
  const [problem, setProblem] = useState(false);
  const [remember, setRemember] = useState(remembered !== null);

  function update(next: Ink | null) {
    onChange(next);
    if (remember && next) rememberInk(next);
  }

  function choose(next: Mode) {
    setMode(next);
    setProblem(false);
    setName('');
    setPicture(null);
    onChange(next === 'saved' ? saved : null);
  }

  useEffect(() => {
    if (mode !== 'type' || !canvas.current) return;
    let alive = true;
    const target = canvas.current;
    if (name.trim()) void drawName(target, name.trim()).then((next) => alive && update(next));
    else {
      target.getContext('2d')?.clearRect(0, 0, target.width, target.height);
      onChange(null);
    }
    return () => {
      alive = false;
    };
    // The callbacks change at every render; only the text matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, name]);

  useEffect(() => {
    if (!picture) return;
    let alive = true;
    readPicture(picture, transparent).then(
      (next) => {
        if (!alive) return;
        setProblem(!next);
        update(next);
      },
      () => alive && setProblem(true),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picture, transparent]);

  function clear() {
    const target = canvas.current;
    target?.getContext('2d')?.clearRect(0, 0, target.width, target.height);
    setName('');
    onChange(null);
  }

  function stroke(event: PointerEvent<HTMLCanvasElement>) {
    const target = event.currentTarget;
    const context = target.getContext('2d');
    if (!context) return;
    const rect = target.getBoundingClientRect();
    const to = {
      x: ((event.clientX - rect.left) * target.width) / rect.width,
      y: ((event.clientY - rect.top) * target.height) / rect.height,
    };
    const from = last.current ?? to;
    context.strokeStyle = INK;
    context.lineWidth = 5 + (event.pressure || 0.5) * 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    last.current = to;
  }

  function endStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (!last.current) return;
    last.current = null;
    void trimInk(event.currentTarget).then(update);
  }

  return (
    <div className="stack">
      <fieldset>
        <legend className="visually-hidden">{t('sign.how')}</legend>
        <div className="tabs">
          {MODES.map(({ id: value, icon }) => (
            <label key={value} className="tab">
              <input type="radio" name={`${id}-mode`} checked={mode === value} onChange={() => choose(value)} />
              <Icon name={icon} />
              {t(`sign.${value}`)}
            </label>
          ))}
          {saved && (
            <label className="tab">
              <input type="radio" name={`${id}-mode`} checked={mode === 'saved'} onChange={() => choose('saved')} />
              <Icon name="check" />
              {t('sign.saved')}
            </label>
          )}
        </div>
      </fieldset>

      {mode === 'draw' && <p id={`${id}-help`}>{t('sign.drawHelp')}</p>}
      {mode === 'type' && (
        <div className="field">
          <label htmlFor={`${id}-name`}>{t('sign.name')}</label>
          <input
            id={`${id}-name`}
            className="input"
            type="text"
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </div>
      )}
      {mode === 'import' && (
        <>
          <input
            id={`${id}-file`}
            className="visually-hidden file-input"
            type="file"
            accept="image/png,image/jpeg"
            onChange={(event) => setPicture(event.currentTarget.files?.[0] ?? null)}
          />
          <label htmlFor={`${id}-file`} className="button">
            <Icon name="image" />
            {t('sign.choosePicture')}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={transparent}
              onChange={(event) => setTransparent(event.currentTarget.checked)}
            />
            {t('sign.transparent')}
          </label>
          {problem && <Notice tone="error">{t('sign.badPicture')}</Notice>}
        </>
      )}

      {mode === 'draw' || mode === 'type' ? (
        <canvas
          key={mode}
          ref={canvas}
          className={mode === 'draw' ? 'pad pad-draw' : 'pad'}
          width={900}
          height={300}
          role="img"
          aria-label={t('sign.area')}
          aria-describedby={mode === 'draw' ? `${id}-help` : undefined}
          onPointerDown={(event) => {
            if (mode !== 'draw') return;
            event.currentTarget.setPointerCapture(event.pointerId);
            last.current = null;
            stroke(event);
          }}
          onPointerMove={(event) => last.current && stroke(event)}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
        />
      ) : (
        ink && <img className="pad pad-image" src={ink.url} alt={t('sign.area')} />
      )}

      {ink && mode === 'draw' && (
        <button type="button" className="button" onClick={clear}>
          {t('sign.clear')}
        </button>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => {
            const on = event.currentTarget.checked;
            setRemember(on && (!ink || rememberInk(ink)));
          }}
        />
        {t('sign.remember')}
      </label>
      {(saved || remember) && (
        <button
          type="button"
          className="button"
          onClick={() => {
            rememberInk(null);
            setSaved(null);
            setRemember(false);
            if (mode === 'saved') choose('draw');
          }}
        >
          <Icon name="trash" />
          {t('sign.forget')}
        </button>
      )}
    </div>
  );
}
