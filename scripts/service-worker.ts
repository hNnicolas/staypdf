interface Files {
  version: string;
  /** Pages, styles, texts and fonts: stored at the first visit. */
  shell: string[];
  /** Everything else that may be stored when used. */
  assets: string[];
}

/** Offline use. Only the files of the site go through here: documents never leave the page's memory. */
export function serviceWorker({ version, shell, assets }: Files): string {
  return `const CACHE = 'staypdf-${version}';
const SHELL = ${JSON.stringify(shell)};
const ASSETS = new Set(${JSON.stringify(assets)});

async function olderCaches() {
  const names = (await caches.keys()).filter((name) => name.startsWith('staypdf-') && name !== CACHE);
  return Promise.all(names.map((name) => caches.open(name)));
}

// Tools already used stay available offline after an update, when their files did not change.
async function keepUsedFiles(cache) {
  for (const old of await olderCaches()) {
    for (const request of await old.keys()) {
      const { pathname } = new URL(request.url);
      if (ASSETS.has(pathname)) await cache.put(request, await old.match(request));
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(SHELL.map((url) => new Request(url, { cache: 'no-cache' })));
      await keepUsedFiles(cache);
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((name) => name.startsWith('staypdf-') && name !== CACHE))
      .then((names) => Promise.all(names.map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// Some addresses, such as /offline.json, are the same in every version.
async function find(request, options) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, options)) ?? caches.match(request, options);
}

async function page(request) {
  try {
    return await fetch(request);
  } catch {
    const options = { ignoreSearch: true, ignoreVary: true };
    return (await find(request, options)) ?? (await find('/', options)) ?? Response.error();
  }
}

async function file(request) {
  const stored = await find(request, { ignoreVary: true });
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE);
    // A full disk must not break the page.
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

// Files the page loaded before this worker was in charge.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') return self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const url of event.data) {
        if (ASSETS.has(url) && !(await cache.match(url))) await cache.add(url).catch(() => {});
      }
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (ASSETS.has(url.pathname) || SHELL.includes(url.pathname)) event.respondWith(file(request));
});
`;
}
