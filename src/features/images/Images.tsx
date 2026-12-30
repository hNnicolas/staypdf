import { useEffect, useId, useRef, useState } from 'react';
import { newFileId, useApp } from '../../app-context';
import { Heading } from '../../components/ui/Heading';
import { Icon } from '../../components/ui/Icon';
import { Notice } from '../../components/ui/Notice';
import { PictureList } from '../../components/ui/PictureList';
import { Progress } from '../../components/ui/Progress';
import { Steps } from '../../components/ui/Steps';
import { useDrop } from '../../components/ui/useDrop';
import type { Key } from '../../i18n';
import {
  PICTURE_TYPES,
  uniqueNames,
  withExtension,
  type OutputFile,
  type PictureFormat,
} from '../../lib/images/formats';
import { JobError, runJob } from '../../lib/pdf/jobs';
import { errorKey } from '../flow/errors';
import { Result } from '../flow/Result';
import { FormatChoice } from './FormatChoice';

const FORMATS = ['pdf', 'jpg', 'png', 'webp'] as const;
const POINTS = [1, 2, 3] as const;

interface Picture {
  key: number;
  file: File;
  preview: string;
}

interface Output extends OutputFile {
  type: string;
  pictures: number;
  skipped: string[];
  reduced: boolean;
}

export function Images() {
  const { t, go } = useApp();
  const id = useId();
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [format, setFormat] = useState<PictureFormat | 'pdf'>('pdf');
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<Key | null>(null);
  const [result, setResult] = useState<Output | null>(null);
  const abort = useRef<AbortController | null>(null);
  const urls = useRef<string[]>([]);
  const nextKey = useRef(1);
  const list = useRef<HTMLHeadingElement>(null);
  const busy = done !== null;

  useEffect(() => {
    const made = urls.current;
    return () => {
      abort.current?.abort();
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function add(files: File[]) {
    if (busy || result) return;
    setError(null);
    const added = files.map((file) => {
      const preview = URL.createObjectURL(file);
      urls.current.push(preview);
      return { key: nextKey.current++, file, preview };
    });
    setPictures((all) => [...all, ...added]);
  }
  const dragging = useDrop(add);

  async function start() {
    setError(null);
    setDone(0);
    abort.current = new AbortController();
    const { signal } = abort.current;
    try {
      const files: OutputFile[] = [];
      const skipped: string[] = [];
      let reduced = false;
      for (const [i, { file }] of pictures.entries()) {
        try {
          const converted = await runJob('picture', { picture: file, format }, { signal });
          files.push({ name: withExtension(file.name, format), bytes: converted.bytes });
          reduced ||= converted.reduced;
        } catch (problem) {
          // One bad file must not lose the others.
          if (!(problem instanceof JobError) || problem.code !== 'unreadable') throw problem;
          skipped.push(file.name);
        }
        setDone(i + 1);
      }
      const [first] = files;
      if (!first) {
        setError('images.unreadable');
        return;
      }
      const common = { pictures: files.length, skipped, reduced };
      if (format === 'pdf') {
        const bytes = await runJob('images', { pictures: files.map((file) => file.bytes) }, { signal });
        const name = files.length === 1 ? first.name : 'images.pdf';
        setResult({ ...common, name, bytes, type: 'application/pdf' });
      } else if (files.length === 1) {
        setResult({ ...common, ...first, type: PICTURE_TYPES[format] });
      } else {
        const names = uniqueNames(files.map((file) => file.name));
        const zipped = files.map(({ name, bytes }, i) => ({ name: names[i] ?? name, bytes }));
        const bytes = await runJob('zip', { files: zipped }, { signal });
        setResult({ ...common, name: 'images.zip', bytes, type: 'application/zip' });
      }
    } catch (problem) {
      setError(errorKey(problem) ?? null);
    } finally {
      setDone(null);
    }
  }

  if (result) {
    const { name, bytes, type, skipped } = result;
    const pdf = type === 'application/pdf';
    return (
      <Result
        name={name}
        bytes={bytes}
        type={type}
        downloadLabel={t(pdf ? 'images.downloadPdf' : result.pictures > 1 ? 'images.downloadZip' : 'images.download')}
        next={
          pdf ? { id: newFileId(), name, bytes, pages: result.pictures, signed: false, wasProtected: false } : undefined
        }
        anotherLabel={t('images.home')}
        notes={
          <>
            {skipped.length > 0 && <Notice tone="warn">{t('images.skipped', { names: skipped.join(', ') })}</Notice>}
            {result.reduced && <Notice tone="warn">{t('images.reduced')}</Notice>}
          </>
        }
        onBack={() => setResult(null)}
      />
    );
  }

  const more = pictures.length > 0;
  const chooser = (
    <div>
      <input
        id={`${id}-files`}
        className="visually-hidden file-input"
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        onChange={(event) => {
          add([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = '';
        }}
      />
      <label htmlFor={`${id}-files`} className={`button button-big${more ? '' : ' button-main'}`}>
        <Icon name={more ? 'plus' : 'image'} />
        {t(more ? 'images.more' : 'images.choose')}
      </label>
    </div>
  );

  return (
    <>
      <Steps current={more ? 3 : 1} onBack={() => go('home')} />
      <div className="stack">
        <Heading>{t('images.title')}</Heading>
        {!more && <p className="lead">{t('images.lead')}</p>}
        {busy ? (
          <Progress
            label={t('images.working')}
            done={done}
            total={pictures.length}
            onCancel={() => abort.current?.abort()}
          />
        ) : (
          <>
            {chooser}
            {!more && <p className="muted drop-hint">{t('images.drop')}</p>}
            <p className="with-icon private">
              <Icon name="lock" />
              {t('scan.private')}
            </p>
            {error && <Notice tone="error">{t(error)}</Notice>}
            {more ? (
              <form
                className="stack wide"
                onSubmit={(event) => {
                  event.preventDefault();
                  void start();
                }}
              >
                <FormatChoice formats={FORMATS} value={format} onChange={setFormat} />
                <button type="submit" className="button button-main button-big">
                  <Icon name="images" />
                  {t('images.start')}
                </button>
                <h2 ref={list} tabIndex={-1}>
                  {t.plural('images.count', pictures.length)}
                </h2>
                <PictureList
                  items={pictures}
                  words="images"
                  label={(item) => item.file.name}
                  onChange={setPictures}
                  onRemoved={() => list.current?.focus()}
                />
              </form>
            ) : (
              <section className="prose">
                <h2>{t('start.know')}</h2>
                <ul>
                  {POINTS.map((n) => (
                    <li key={n}>{t(`images.${n}`)}</li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
      {dragging && !busy && (
        <div className="drop-overlay" aria-hidden="true">
          {t('images.dropNow')}
        </div>
      )}
    </>
  );
}
