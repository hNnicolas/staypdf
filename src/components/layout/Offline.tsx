import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app-context';
import { formatSize } from '../../i18n';
import { missingFiles, sizeOf, storeTools, toolFiles } from '../../lib/offline';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { Progress } from '../ui/Progress';

type State = 'idle' | 'loading' | 'ready' | 'failed' | 'unsupported';

export function Offline() {
  const { t, locale } = useApp();
  const [state, setState] = useState<State>('idle');
  const [size, setSize] = useState(0);
  const [done, setDone] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const work = useRef<AbortController | null>(null);

  useEffect(() => {
    let left = false;
    const look = async () => {
      if (!('serviceWorker' in navigator) || !('caches' in window)) return setState('unsupported');
      const files = await toolFiles();
      const missing = await missingFiles(files);
      if (left) return;
      setSize(sizeOf(files));
      if (missing.length === 0) setState('ready');
    };
    look().catch(() => {});
    return () => {
      left = true;
      work.current?.abort();
    };
  }, []);

  async function start() {
    const controller = new AbortController();
    work.current = controller;
    setDone(0);
    setState('loading');
    panel.current?.focus();
    // Asks the browser not to clean these files up when the disk fills.
    void navigator.storage?.persist?.().catch(() => false);
    try {
      await storeTools((bytes, total) => {
        setDone(bytes);
        setSize(total);
      }, controller.signal);
      setState('ready');
    } catch {
      controller.abort();
      if (work.current === controller) setState('failed');
    }
    panel.current?.focus();
  }

  function cancel() {
    work.current?.abort();
    work.current = null;
    setState('idle');
    panel.current?.focus();
  }

  return (
    <section className="section" id="offline" aria-labelledby="offline-title">
      <div className="wrap offline">
        <h2 id="offline-title">{t('offline.title')}</h2>
        <p>{t('offline.text')}</p>
        <div ref={panel} tabIndex={-1} role="group" aria-labelledby="offline-title" className="offline-panel">
          {state === 'ready' && (
            <Notice tone="ok" live>
              {t('offline.ready')}
            </Notice>
          )}
          {state === 'unsupported' && <Notice>{t('offline.unsupported')}</Notice>}
          {state === 'failed' && <Notice tone="error">{t('offline.failed')}</Notice>}
          {state === 'loading' && (
            <Progress
              label={
                size
                  ? t('offline.progress', { done: formatSize(done, locale), total: formatSize(size, locale) })
                  : t('progress.working')
              }
              done={done}
              total={size}
              onCancel={cancel}
            />
          )}
          {(state === 'idle' || state === 'failed') && (
            <button type="button" className="button" onClick={() => void start()}>
              <Icon name="download" />
              {t(state === 'failed' ? 'offline.again' : 'offline.start')}
              {size > 0 && ` (${formatSize(size, locale)})`}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
