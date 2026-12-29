import type { EditView, EngineErrorCode, LineEdit, Request, Response, SaveReport } from './types';

export class EngineError extends Error {
  constructor(readonly code: EngineErrorCode) {
    super(code);
    this.name = 'EngineError';
  }
}

type Pending = { resolve: (value: unknown) => void; reject: (error: EngineError) => void };
type Body<T> = T extends unknown ? Omit<T, 'id'> : never;

/** The text correction engine, running in its own worker so the page never freezes. */
export class Engine {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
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

  private call<T>(body: Body<Request>, transfer: Transferable[] = []): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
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

  terminate(): void {
    this.worker.terminate();
    for (const job of this.pending.values()) job.reject(new EngineError('no_document'));
    this.pending.clear();
  }
}
