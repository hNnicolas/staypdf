import { useEffect, useState } from 'react';
import { formatSize } from '../i18n';
import { useApp } from './context';
import { Icon } from './Icon';
import { Progress } from './Progress';

export const MAC_DOWNLOAD = 'https://github.com/hNnicolas/staypdf/releases/latest/download/StayPDF.dmg';

type State =
  { kind: 'idle' } | { kind: 'preparing'; done: number; total: number } | { kind: 'ready' } | { kind: 'failed' };

interface OfflineMessage {
  type: 'offline';
  ready?: boolean;
  failed?: boolean;
  done?: number;
  total?: number;
  bytes?: number;
}

const isOfflineMessage = (data: unknown): data is OfflineMessage =>
  typeof data === 'object' && data !== null && (data as { type?: unknown }).type === 'offline';

export function Offline() {
  const { t, locale } = useApp();
  const supported = 'serviceWorker' in navigator;
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [bytes, setBytes] = useState<number | null>(null);

  useEffect(() => {
    if (!supported) return;
    const container = navigator.serviceWorker;
    const onMessage = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (!isOfflineMessage(data)) return;
      if (data.bytes) setBytes(data.bytes);
      if (data.ready) setState({ kind: 'ready' });
      else if (data.failed) setState({ kind: 'failed' });
      else if (data.done !== undefined && data.total)
        setState({ kind: 'preparing', done: data.done, total: data.total });
    };
    container.addEventListener('message', onMessage);
    container.startMessages();
    void container.ready.then((registration) => registration.active?.postMessage('offlineStatus'));
    return () => container.removeEventListener('message', onMessage);
  }, [supported]);

  const prepare = async () => {
    setState({ kind: 'preparing', done: 0, total: 1 });
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.active) registration.active.postMessage('offlineAll');
    else setState({ kind: 'failed' });
  };

  const percent = state.kind === 'preparing' ? Math.floor((state.done / state.total) * 100) : 0;

  return (
    <section className="offline" aria-labelledby="offline-title">
      <h2 id="offline-title">{t('offline.heading')}</h2>
      <p>{t('offline.lead')}</p>
      <div className="offline-mac">
        <a className="button button-primary" href={MAC_DOWNLOAD} aria-describedby="offline-mac-help">
          <Icon name="download" size={20} />
          {t('offline.mac')}
        </a>
        <p id="offline-mac-help">{t('offline.macHelp')}</p>
        <p className="offline-note">{t('offline.macFirstOpen')}</p>
      </div>
      {supported ? (
        <div className="offline-browser">
          <p>{t('offline.browser')}</p>
          {state.kind === 'preparing' ? (
            <Progress
              label={t('offline.preparing', { percent: Math.floor(percent / 10) * 10 })}
              done={state.done}
              total={state.total}
            />
          ) : state.kind === 'ready' ? (
            <p className="offline-ready" role="status">
              <Icon name="check" size={20} />
              {t('offline.ready')}
            </p>
          ) : (
            <>
              <button
                type="button"
                className="button"
                onClick={() => void prepare()}
                aria-describedby={bytes ? 'offline-size' : undefined}
              >
                {t('offline.prepare')}
              </button>
              {bytes !== null && (
                <p id="offline-size" className="offline-note">
                  {t('offline.size', { size: formatSize(bytes, locale) })}
                </p>
              )}
              <p role="status" className="offline-error">
                {state.kind === 'failed' && t('offline.failed')}
              </p>
            </>
          )}
        </div>
      ) : (
        <p>{t('offline.unsupported')}</p>
      )}
    </section>
  );
}
