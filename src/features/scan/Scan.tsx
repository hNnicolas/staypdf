import { useEffect, useId, useRef, useState } from 'react';
import { newFileId, useApp, useUnsaved } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { Progress } from '../../components/ui/Progress';
import { Steps } from '../../components/ui/Steps';
import { useMedia } from '../../components/ui/useMedia';
import type { Key } from '../../i18n';
import { runJob, type ScanLook, type ScannedPage } from '../../lib/pdf/jobs';
import type { Corners } from '../../lib/scan/geometry';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { Adjust } from './Adjust';
import { Camera } from './Camera';

interface Shot {
  picture: Blob;
  url: string;
  corners: Corners;
  look: ScanLook;
}

interface Page extends Shot {
  key: number;
  jpeg: Uint8Array;
  preview: string;
}

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function Scan() {
  const { t, go } = useApp();
  const id = useId();
  const touch = useMedia('(pointer: coarse)');
  const [live, setLive] = useState(false);
  const [queue, setQueue] = useState<Blob[]>([]);
  const [shot, setShot] = useState<(Shot & { replaces?: number }) | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<{ bytes: Uint8Array; pages: number } | null>(null);
  const urls = useRef<string[]>([]);
  const nextKey = useRef(1);
  const list = useRef<HTMLHeadingElement>(null);
  useUnsaved((pages.length > 0 || shot !== null) && !result);

  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const urlOf = (picture: Blob) => {
    const url = URL.createObjectURL(picture);
    urls.current.push(url);
    return url;
  };

  // Pictures are straightened one at a time.
  const [next] = queue;
  useEffect(() => {
    if (!next || shot) return;
    let alive = true;
    runJob('findPaper', { picture: next }).then(
      (corners) => {
        if (!alive) return;
        setShot({ picture: next, url: urlOf(next), corners, look: 'document' });
        setQueue((all) => all.slice(1));
      },
      (problem) => {
        if (!alive) return;
        const key = errorKey(problem);
        setError(key === 'error.generic' ? 'scan.badPicture' : (key ?? null));
        setQueue((all) => all.slice(1));
      },
    );
    return () => {
      alive = false;
    };
    // `shot` closes before the next picture is taken from the queue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, shot === null]);

  function add(files: Iterable<Blob>) {
    setError(null);
    setLive(false);
    setQueue((all) => [...all, ...files]);
  }

  async function confirm(corners: Corners, look: ScanLook) {
    if (!shot) return;
    setBusy(true);
    setError(null);
    try {
      const { jpeg }: ScannedPage = await runJob('straighten', { picture: shot.picture, corners, look });
      const { replaces, picture, url } = shot;
      const page: Page = {
        key: replaces ?? nextKey.current++,
        picture,
        url,
        corners,
        look,
        jpeg,
        preview: urlOf(new Blob([jpeg as BlobPart], { type: 'image/jpeg' })),
      };
      setPages((all) =>
        replaces === undefined ? [...all, page] : all.map((old) => (old.key === replaces ? page : old)),
      );
      setShot(null);
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, by: -1 | 1) {
    setPages((all) => {
      const order = [...all];
      const [page] = order.splice(index, 1);
      if (page) order.splice(index + by, 0, page);
      return order;
    });
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const bytes = await runJob('images', { jpegs: pages.map((page) => page.jpeg) });
      setResult({ bytes, pages: pages.length });
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const name = `scan-${today()}.pdf`;
    return (
      <Result
        name={name}
        bytes={result.bytes}
        downloadLabel={t('scan.download')}
        next={{ id: newFileId(), name, bytes: result.bytes, pages: result.pages, signed: false, wasProtected: false }}
        notes={<Notice>{t('scan.noText')}</Notice>}
        onBack={() => setResult(null)}
      />
    );
  }

  const steps = <Steps current={pages.length > 0 || shot ? 3 : 1} onBack={() => (shot ? setShot(null) : go('home'))} />;
  if (shot) {
    return (
      <>
        {steps}
        <Adjust
          key={shot.url}
          {...shot}
          busy={busy}
          onConfirm={(corners, look) => void confirm(corners, look)}
          onCancel={() => setShot(null)}
        />
        {error && <Notice tone="error">{t(error)}</Notice>}
      </>
    );
  }

  const more = pages.length > 0;
  return (
    <>
      {steps}
      <div className="stack">
        <Heading>{t('scan.title')}</Heading>
        <p>{t('scan.help')}</p>
        {live ? (
          <Camera onPicture={(picture) => add([picture])} onClose={() => setLive(false)} />
        ) : busy || next ? (
          <Progress label={t(next ? 'scan.opening' : 'scan.creating')} />
        ) : (
          <div className="row">
            {touch ? (
              <span>
                <input
                  id={`${id}-camera`}
                  className="visually-hidden file-input"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => {
                    add([...(event.currentTarget.files ?? [])]);
                    event.currentTarget.value = '';
                  }}
                />
                <label htmlFor={`${id}-camera`} className="button button-main button-big">
                  <Icon name="camera" />
                  {t(more ? 'scan.another' : 'scan.camera')}
                </label>
              </span>
            ) : (
              <button type="button" className="button button-main button-big" onClick={() => setLive(true)}>
                <Icon name="camera" />
                {t(more ? 'scan.another' : 'scan.camera')}
              </button>
            )}
            <span>
              <input
                id={`${id}-files`}
                className="visually-hidden file-input"
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  add([...(event.currentTarget.files ?? [])]);
                  event.currentTarget.value = '';
                }}
              />
              <label htmlFor={`${id}-files`} className="button button-big">
                <Icon name="image" />
                {t('scan.images')}
              </label>
            </span>
          </div>
        )}
        <p className="with-icon private">
          <Icon name="lock" />
          {t('scan.private')}
        </p>
        {error && <Notice tone="error">{t(error)}</Notice>}
        {more && (
          <>
            <h2 ref={list} tabIndex={-1}>
              {t.plural('scan.pages', pages.length)}
            </h2>
            <ol className="scans">
              {pages.map((page, i) => {
                const n = { page: i + 1 };
                const remove = () => {
                  setPages((all) => all.filter((other) => other.key !== page.key));
                  list.current?.focus();
                };
                return (
                  <li key={page.key}>
                    <img src={page.preview} alt={t('page.image', n)} />
                    <div className="row">
                      <button
                        type="button"
                        className="button icon-button"
                        aria-label={t('scan.earlier', n)}
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <Icon name="up" />
                      </button>
                      <button
                        type="button"
                        className="button icon-button"
                        aria-label={t('scan.later', n)}
                        disabled={i === pages.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <Icon name="down" />
                      </button>
                      <button
                        type="button"
                        className="button icon-button"
                        aria-label={t('scan.readjust', n)}
                        onClick={() => setShot({ ...page, replaces: page.key })}
                      >
                        <Icon name="crop" />
                      </button>
                      <button
                        type="button"
                        className="button icon-button"
                        aria-label={t('scan.remove', n)}
                        onClick={remove}
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              className="button button-main button-big"
              disabled={busy || live || next !== undefined}
              onClick={() => void create()}
            >
              <Icon name="check" />
              {t('scan.create')}
            </button>
          </>
        )}
      </div>
    </>
  );
}
