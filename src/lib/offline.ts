interface SiteFile {
  url: string;
  size: number;
}

const STORAGE_KEY = 'staypdf-offline';
const AT_ONCE = 4;
const TRIES = 3;

/** The files of the tools, from the largest to the smallest. */
export async function toolFiles(): Promise<SiteFile[]> {
  const response = await fetch('/offline.json');
  if (!response.ok) throw new Error(`offline.json: ${response.status}`);
  return (await response.json()) as SiteFile[];
}

export async function missingFiles(files: SiteFile[]): Promise<SiteFile[]> {
  const stored = await Promise.all(files.map(({ url }) => caches.match(url, { ignoreVary: true })));
  return files.filter((_, index) => !stored[index]);
}

export const sizeOf = (files: SiteFile[]) => files.reduce((total, { size }) => total + size, 0);

function change(target: EventTarget, event: string, until: () => boolean, signal?: AbortSignal): Promise<void> {
  if (until()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const limit = setTimeout(() => reject(new Error(`no ${event}`)), 60_000);
    signal?.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
    target.addEventListener(event, () => {
      if (!until()) return;
      clearTimeout(limit);
      resolve();
    });
  });
}

/** The version of the site that waits for the older one to leave, once it is ready. */
async function waitingWorker(signal?: AbortSignal): Promise<ServiceWorker | null> {
  const registration = await navigator.serviceWorker.ready;
  await registration.update().catch(() => {});
  const { installing } = registration;
  if (installing) await change(installing, 'statechange', () => installing.state !== 'installing', signal);
  return registration.waiting;
}

/** Only the current version knows, and stores, the current files. */
async function currentWorkerInCharge(signal?: AbortSignal): Promise<void> {
  const worker = navigator.serviceWorker;
  await change(worker, 'controllerchange', () => worker.controller !== null, signal);
  const waiting = await waitingWorker(signal);
  if (!waiting) return;
  const older = worker.controller;
  waiting.postMessage('activate');
  await change(worker, 'controllerchange', () => worker.controller !== older, signal);
  await change(waiting, 'statechange', () => waiting.state === 'activated', signal);
}

/** The worker says nothing when the disk is full, so only what is really stored counts. */
async function store(file: SiteFile, signal?: AbortSignal): Promise<void> {
  for (let tries = 1; ; tries++) {
    try {
      const response = await fetch(file.url, { signal });
      // Read to the end without keeping it in memory.
      await response.body?.pipeTo(new WritableStream());
    } catch {
      signal?.throwIfAborted();
    }
    if ((await missingFiles([file])).length === 0) return;
    if (tries === TRIES || !navigator.onLine) throw new Error(`${file.url} was not stored`);
    await new Promise((resolve) => setTimeout(resolve, tries * 500));
    signal?.throwIfAborted();
  }
}

export async function storeTools(onProgress?: (done: number, total: number) => void, signal?: AbortSignal) {
  await currentWorkerInCharge(signal);
  const files = await toolFiles();
  const waiting = await missingFiles(files);
  if (waiting.length > 0 && !navigator.onLine) throw new Error('no connection');
  const total = sizeOf(files);
  let done = total - sizeOf(waiting);
  onProgress?.(done, total);
  const next = async (): Promise<void> => {
    for (let file = waiting.shift(); file; file = waiting.shift()) {
      await store(file, signal);
      done += file.size;
      onProgress?.(done, total);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Without it, an update is not completed by itself.
  }
}

/** After an update of the site, gets the new files for the people who asked for all the tools. */
export async function refreshTools(): Promise<void> {
  if (localStorage.getItem(STORAGE_KEY) !== '1') return;
  // Without a request, the new version waits: other pages may still use the older one.
  if (!(await waitingWorker())) await storeTools();
}
