import type {
  ConvertReport,
  DocxLayout,
  EditView,
  EngineErrorCode,
  LineEdit,
  Request,
  Response,
  SaveReport,
} from './engine-types';

export class EngineError extends Error {
  constructor(readonly code: EngineErrorCode) {
    super(code);
    this.name = 'EngineError';
  }
}

type Pending = { resolve: (value: unknown) => void; reject: (error: EngineError) => void };
type Body<T> = T extends unknown ? Omit<T, 'id'> : never;

/** The Rust engine (corrections and Word), running in its own worker so the page never freezes. */
export class Engine {
  private worker = new Worker(new URL('../../workers/engine.worker.ts', import.meta.url), { type: 'module' });
  private pending = new Map<number, Pending>();
  private nextId = 1;

  constructor() {
    this.worker.onmessage = (event: MessageEvent<Response>) => {
      const res = event.data;
      const job = this.pending.get(res.id);
      if (!job) return;
      this.pending.delete(res.id);
      if (res.ok) job.resolve(res.value);
      else job.reject(new EngineError(res.code));
    };
    this.worker.onerror = () => {
      for (const job of this.pending.values()) job.reject(new EngineError('load_failed'));
      this.pending.clear();
    };
  }

  private call<T>(body: Body<Request>, transfer: Transferable[] = [], timeoutMs = 120_000): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      // The engine is single-threaded: past the limit, only ending the worker stops it.
      const timer = setTimeout(() => this.stop('too_slow'), timeoutMs);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value as T);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.worker.postMessage({ ...body, id } as Request, transfer);
    });
  }

  open(bytes: Uint8Array): Promise<EditView> {
    const copy = bytes.slice();
    return this.call({ type: 'open', bytes: copy }, [copy.buffer]);
  }

  font(index: number): Promise<Uint8Array | null> {
    return this.call({ type: 'font', index });
  }

  preview(page: number, edits: LineEdit[], dpi: number): Promise<Uint8Array> {
    return this.call({ type: 'preview', page, edits, dpi });
  }

  save(edits: LineEdit[]): Promise<{ report: SaveReport; pdf: Uint8Array }> {
    return this.call({ type: 'save', edits });
  }

  convert(bytes: Uint8Array, layout: DocxLayout): Promise<{ report: ConvertReport; docx: Uint8Array }> {
    const copy = bytes.slice();
    return this.call({ type: 'convert', bytes: copy, layout }, [copy.buffer], 600_000);
  }

  terminate(): void {
    this.stop('cancelled');
  }

  private stop(code: EngineErrorCode): void {
    this.worker.terminate();
    for (const job of this.pending.values()) job.reject(new EngineError(code));
    this.pending.clear();
  }
}
