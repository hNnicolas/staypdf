import { createContext, useContext, useEffect } from 'react';
import type { Locale, Translate } from './i18n';
import type { PageId } from './routes';

/** The PDF being worked on. It only ever lives in this tab's memory. */
export interface PdfFile {
  id: number;
  name: string;
  /** Never encrypted: a protected file is decrypted once, when it is opened. */
  bytes: Uint8Array;
  pages: number;
  signed: boolean;
  wasProtected: boolean;
}

export interface AppState {
  locale: Locale;
  t: Translate;
  file: PdfFile | null;
  /** Changes screen, after a confirmation when work would be lost. `file` replaces the current one. */
  go: (page: PageId, file?: PdfFile | null) => void;
  /** Work that would be lost by leaving the screen or the site. */
  setUnsaved: (unsaved: boolean) => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('AppContext missing');
  return state;
}

export function useUnsaved(unsaved: boolean): void {
  const { setUnsaved } = useApp();
  useEffect(() => {
    if (!unsaved) return;
    setUnsaved(true);
    return () => setUnsaved(false);
  }, [unsaved, setUnsaved]);
}

let nextId = 1;
export const newFileId = () => nextId++;
