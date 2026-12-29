/// <reference lib="webworker" />
import init, { convert, font_bytes, open, preview, save } from '../engine/pkg/staypdf_wasm.js';
import wasmUrl from '../engine/pkg/staypdf_wasm_bg.wasm?url';
import type { EngineErrorCode, Request, Response } from '../lib/pdf/engine-types';

const ready = init({ module_or_path: wasmUrl });
const scope = self as unknown as DedicatedWorkerGlobalScope;

function reply(response: Response, transfer: Transferable[] = []) {
  scope.postMessage(response, transfer);
}

function codeOf(error: unknown): EngineErrorCode {
  return typeof error === 'string' ? (error as EngineErrorCode) : 'corrupt';
}

/** The engine returns a length, a JSON header, then the file. */
function unframe(out: Uint8Array) {
  const length = new DataView(out.buffer, out.byteOffset, 4).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(out.subarray(4, 4 + length))) as unknown;
  return { header, body: out.slice(4 + length) };
}

scope.onmessage = async (event: MessageEvent<Request>) => {
  const req = event.data;
  try {
    await ready;
  } catch {
    reply({ id: req.id, ok: false, code: 'load_failed' });
    return;
  }
  try {
    switch (req.type) {
      case 'open': {
        const view = JSON.parse(open(req.bytes)) as { ok: boolean; code?: EngineErrorCode };
        if (!view.ok) reply({ id: req.id, ok: false, code: view.code ?? 'corrupt' });
        else reply({ id: req.id, ok: true, value: view });
        break;
      }
      case 'font': {
        const bytes = font_bytes(req.index);
        reply({ id: req.id, ok: true, value: bytes ?? null }, bytes ? [bytes.buffer] : []);
        break;
      }
      case 'preview': {
        const png = preview(req.page, JSON.stringify(req.edits), req.dpi);
        reply({ id: req.id, ok: true, value: png }, [png.buffer]);
        break;
      }
      case 'save': {
        const { header, body } = unframe(save(JSON.stringify(req.edits)));
        reply({ id: req.id, ok: true, value: { report: header, pdf: body } }, [body.buffer]);
        break;
      }
      case 'convert': {
        const { header, body } = unframe(convert(req.bytes, req.layout));
        reply({ id: req.id, ok: true, value: { report: header, docx: body } }, [body.buffer]);
        break;
      }
    }
  } catch (error) {
    reply({ id: req.id, ok: false, code: codeOf(error) });
  }
};
