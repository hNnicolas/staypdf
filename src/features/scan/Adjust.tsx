import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useApp } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import type { Key } from '../../i18n';
import type { ScanLook } from '../../lib/pdf/jobs';
import { FULL, isUsable, type Corners, type Point } from '../../lib/scan/geometry';

const NAMES: Key[] = ['scan.topLeft', 'scan.topRight', 'scan.bottomRight', 'scan.bottomLeft'];
const LOOKS: ScanLook[] = ['document', 'photo'];
const clamp = (value: number) => Math.min(1, Math.max(0, value));

interface Props {
  url: string;
  corners: Corners;
  look: ScanLook;
  busy: boolean;
  onConfirm: (corners: Corners, look: ScanLook) => void;
  onCancel: () => void;
}

export function Adjust({ url, corners: initial, look: initialLook, busy, onConfirm, onCancel }: Props) {
  const { t } = useApp();
  const id = useId();
  const stage = useRef<HTMLDivElement>(null);
  const [corners, setCorners] = useState(initial);
  const [look, setLook] = useState(initialLook);
  const usable = isUsable(corners);

  const move = (index: number, to: Point) =>
    setCorners((all) => all.map((p, i) => (i === index ? { x: clamp(to.x), y: clamp(to.y) } : p)) as Corners);

  function onPointerMove(event: PointerEvent<HTMLButtonElement>, index: number) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !stage.current) return;
    const rect = stage.current.getBoundingClientRect();
    move(index, { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height });
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.shiftKey ? 0.05 : 0.01;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    const from = corners[index];
    if ((!dx && !dy) || !from) return;
    event.preventDefault();
    move(index, { x: from.x + dx, y: from.y + dy });
  }

  return (
    <div className="stack">
      <Heading>{t('scan.adjustTitle')}</Heading>
      <p id={`${id}-help`}>{t('scan.adjustHelp')}</p>
      <div className="corner-stage" ref={stage}>
        <img src={url} alt={t('scan.picture')} draggable={false} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={corners.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')} />
        </svg>
        {corners.map((point, i) => (
          <button
            key={NAMES[i]}
            type="button"
            className="corner"
            aria-label={t(NAMES[i] ?? 'scan.topLeft')}
            aria-describedby={`${id}-help`}
            style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={(event) => onPointerMove(event, i)}
            onKeyDown={(event) => onKeyDown(event, i)}
          />
        ))}
      </div>
      <button type="button" className="button" onClick={() => setCorners(FULL)}>
        {t('scan.whole')}
      </button>
      <fieldset className="choices">
        <legend>{t('scan.look')}</legend>
        {LOOKS.map((value) => (
          <label key={value} className="choice">
            <input type="radio" name={`${id}-look`} checked={look === value} onChange={() => setLook(value)} />
            <span>
              <strong>{t(`scan.${value}`)}</strong>
              <span className="muted">{t(`scan.${value}Help`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {!usable && <Notice tone="warn">{t('scan.crossed')}</Notice>}
      {busy ? (
        <Progress label={t('scan.straightening')} />
      ) : (
        <div className="row">
          <button
            type="button"
            className="button button-main"
            disabled={!usable}
            onClick={() => onConfirm(corners, look)}
          >
            <Icon name="check" />
            {t('scan.keep')}
          </button>
          <button type="button" className="button" onClick={onCancel}>
            {t('scan.discard')}
          </button>
        </div>
      )}
    </div>
  );
}
