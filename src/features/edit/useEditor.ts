import { useEffect, useState } from 'react';
import type { Key } from '../../i18n';
import { Engine } from '../../lib/pdf/engine';
import type { EditView } from '../../lib/pdf/engine-types';
import { runJob, type Rotations } from '../../lib/pdf/jobs';
import { findSidewaysPages } from '../../lib/pdf/orientation';
import { errorKey } from '../flow/errors';

export interface OpenEditor {
  engine: Engine;
  view: EditView;
  /** Rotations to put back in the saved file. */
  rotations: Rotations;
  /** Browser font per engine font index, for the text field. */
  fonts: Record<number, string>;
}

let fontSet = 0;

async function loadFonts(engine: Engine, view: EditView, faces: FontFace[]): Promise<Record<number, string>> {
  const prefix = `pdf-${fontSet++}`;
  const names: Record<number, string> = {};
  for (let i = 0; i < view.fonts.length; i++) {
    const data = await engine.font(i);
    if (!data) continue;
    try {
      const face = await new FontFace(`${prefix}-${i}`, data as BufferSource).load();
      document.fonts.add(face);
      faces.push(face);
      names[i] = face.family;
    } catch {
      // The browser refuses this rebuilt font: the page image still shows the real one.
    }
  }
  return names;
}

export function useEditor(bytes: Uint8Array): OpenEditor | { error: Key } | null {
  const [state, setState] = useState<OpenEditor | { error: Key } | null>(null);
  useEffect(() => {
    let alive = true;
    const engine = new Engine();
    const faces: FontFace[] = [];
    void (async () => {
      const { upright, original } = await findSidewaysPages(bytes);
      const sideways = Object.keys(upright).length > 0;
      const readable = sideways ? await runJob('rotate', { bytes, rotations: upright }) : bytes;
      if (!alive) return;
      const view = await engine.open(readable);
      const editor = { engine, view, rotations: original, fonts: {} };
      if (alive) setState(editor);
      const fonts = await loadFonts(engine, view, faces);
      if (alive) setState({ ...editor, fonts });
    })().catch((problem: unknown) => {
      const error = errorKey(problem);
      if (alive && error) setState({ error });
    });
    return () => {
      alive = false;
      engine.terminate();
      for (const face of faces) document.fonts.delete(face);
    };
  }, [bytes]);
  return state;
}
