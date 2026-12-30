import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app-context';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import type { Key } from '../../i18n';

function reason(problem: unknown): Key {
  const name = problem instanceof DOMException ? problem.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'scan.cameraRefused';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'scan.cameraMissing';
  return 'scan.cameraBusy';
}

/** Live view for computers. Phones and tablets use their own camera app, which takes better pictures. */
export function Camera({ onPicture, onClose }: { onPicture: (picture: Blob) => void; onClose: () => void }) {
  const { t } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<'starting' | 'ready' | Key>(() =>
    // Browsers only expose the camera on https and localhost.
    'mediaDevices' in navigator ? 'starting' : 'scan.cameraInsecure',
  );

  useEffect(() => {
    if (!('mediaDevices' in navigator)) return;
    let alive = true;
    let stream: MediaStream | undefined;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } },
      })
      .then(async (opened) => {
        stream = opened;
        if (!alive || !video.current) return stop();
        video.current.srcObject = opened;
        await video.current.play();
        setState('ready');
      })
      .catch((problem: unknown) => alive && setState(reason(problem)));
    return () => {
      alive = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (state === 'ready') shutter.current?.focus();
  }, [state]);

  function take() {
    const view = video.current;
    if (!view) return;
    const canvas = document.createElement('canvas');
    canvas.width = view.videoWidth;
    canvas.height = view.videoHeight;
    canvas.getContext('2d')?.drawImage(view, 0, 0);
    canvas.toBlob((picture) => picture && onPicture(picture), 'image/jpeg', 0.95);
  }

  const failed = state !== 'starting' && state !== 'ready';
  return (
    <div className="stack">
      {failed ? (
        <Notice tone="error">{t(state)}</Notice>
      ) : (
        <>
          <p role="status">{t(state === 'ready' ? 'scan.aim' : 'scan.starting')}</p>
          <div className="camera">
            <video ref={video} muted playsInline aria-label={t('scan.live')} />
          </div>
        </>
      )}
      <div className="row">
        {!failed && (
          <button
            ref={shutter}
            type="button"
            className="button button-main"
            disabled={state !== 'ready'}
            onClick={take}
          >
            <Icon name="camera" />
            {t('scan.take')}
          </button>
        )}
        <button type="button" className="button" onClick={onClose}>
          {t('scan.closeCamera')}
        </button>
      </div>
    </div>
  );
}
