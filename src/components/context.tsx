import { createContext, useContext } from 'react';
import type { Locale, Translate } from '../i18n';
import type { ToolId } from '../routes';

export interface PdfFile {
  name: string;
  bytes: Uint8Array;
  /** Kept in memory only, to reopen the file in another tool. */
  password?: string;
}

export interface AppState {
  locale: Locale;
  t: Translate;
  /** The file being worked on, handed from one tool to the next. */
  file: PdfFile | null;
  setFile: (file: PdfFile | null) => void;
  go: (tool: ToolId | null) => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('AppContext missing');
  return state;
}
