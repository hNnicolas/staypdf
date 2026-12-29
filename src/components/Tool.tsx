import { useState, type ReactNode } from 'react';
import { takeHeadingFocus } from '../focus';
import type { ToolId } from '../routes';
import { useApp, type PdfFile } from './context';
import { FileDrop } from './FileDrop';
import { Icon } from './Icon';

export function ToolHeader({ id, lead }: { id: ToolId; lead?: string }) {
  const { t } = useApp();
  return (
    <header className="tool-header">
      <h1 tabIndex={-1} ref={takeHeadingFocus}>
        <Icon name={id} size={30} />
        {t(`tool.${id}.name`)}
      </h1>
      <p className="lead">{lead ?? t(`tool.${id}.short`)}</p>
    </header>
  );
}

export function FileBar({ file, onChange }: { file: PdfFile; onChange: () => void }) {
  const { t } = useApp();
  return (
    <div className="file-bar">
      <Icon name="file" size={20} />
      <span className="file-name">{file.name}</span>
      <button type="button" className="button button-quiet" onClick={onChange}>
        {t('file.change')}
      </button>
    </div>
  );
}

/** Starts with the file handed over by the previous tool, or asks for one. */
export function useToolFile(): [PdfFile | null, (file: PdfFile | null) => void] {
  const { file, setFile } = useApp();
  const [current, setCurrent] = useState<PdfFile | null>(file);
  return [
    current,
    (next) => {
      setCurrent(next);
      setFile(next);
    },
  ];
}

export function SingleFileTool({
  id,
  lead,
  children,
}: {
  id: ToolId;
  lead?: string;
  children: (file: PdfFile, reset: () => void) => ReactNode;
}) {
  const [file, setFile] = useToolFile();
  return (
    <>
      <ToolHeader id={id} lead={lead} />
      {file ? (
        <>
          <FileBar file={file} onChange={() => setFile(null)} />
          {children(file, () => setFile(null))}
        </>
      ) : (
        <FileDrop onFiles={([first]) => first && setFile(first)} />
      )}
    </>
  );
}

export function errorMessage(error: unknown, t: ReturnType<typeof useApp>['t']): string {
  if (error instanceof DOMException && error.name === 'AbortError') return t('progress.cancelled');
  return t('error.generic');
}
