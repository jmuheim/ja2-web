// Offline support for a self-hosted ja2-web (e.g. an iPad reaching the Mac over Tailscale).
//
//  • e/<hash>/*            engine, content-versioned → cache-first, kept forever.
//  • ja2-gamedata.{js,data} the game data pair. Cached together and versioned by the .data's
//                          Content-Length + Last-Modified: when the server is reachable and has a
//                          different package, both are dropped and fetched again; when it is not
//                          reachable, the cached pair is used.
//  • everything else       network-first with a short timeout, cache as fallback (pages, settings).
//
// Responses are re-wrapped without Content-Encoding/-Length (server.py serves .gz siblings), and
// keep COOP/COEP/CORP so a page served from the cache is still crossOriginIsolated (threads).
// index.html?nosw unregisters this worker and deletes its caches.

const SHELL = 'ja2-shell-v1';
const DATA = 'ja2-data-v1';
const SHELL_FILES = ['index.html', 'settings.html', 'manifest.webmanifest'];
const DATA_JS = new URL('ja2-gamedata.js', self.registration.scope).href;
const DATA_BIN = new URL('ja2-gamedata.data', self.registration.scope).href;
const DATA_VER = new URL('ja2-gamedata.version', self.registration.scope).href;
const TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    for (const f of SHELL_FILES) {
      try {
        const res = await fetch(f, { cache: 'no-store' });
        if (res.ok) await cache.put(new URL(f, self.registration.scope).href, await rewrap(res));
      } catch (e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== DATA) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || req.headers.has('range')) return;
  if (url.pathname.endsWith('.mp4') || url.pathname.endsWith('/sw.js')) return;

  const key = url.origin + url.pathname;
  if (/\/e\/[^/]+\//.test(url.pathname)) event.respondWith(cacheFirst(req, key));
  else if (key === DATA_JS) event.respondWith(dataLoader(req));
  else if (key === DATA_BIN) event.respondWith(dataPackage(req, event));
  else event.respondWith(networkFirst(req, key));
});

// Copy a response with a body we can store and replay: drop the transfer encoding headers (the body
// is already decoded), keep everything else (COOP/COEP/CORP, Content-Type, Last-Modified).
async function rewrap(res, body) {
  const headers = new Headers(res.headers);
  if (headers.has('content-encoding')) { headers.delete('content-encoding'); headers.delete('content-length'); }
  headers.delete('vary');
  return new Response(body === undefined ? await res.arrayBuffer() : body,
                      { status: res.status, statusText: res.statusText, headers });
}

function fetchWithTimeout(input, init) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  return fetch(input, Object.assign({ signal: ctl.signal }, init)).finally(() => clearTimeout(t));
}

async function cacheFirst(req, key) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req.url);
  if (!res.ok) return res;
  const copy = await rewrap(res);
  await cache.put(key, copy.clone());
  return copy;
}

async function networkFirst(req, key) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetchWithTimeout(req.url, { cache: 'no-store' });
    if (!res.ok) return res;
    const copy = await rewrap(res);
    await cache.put(key, copy.clone());
    return copy;
  } catch (e) {
    // Offline. The bare root is the launcher, which can't do anything offline: start the game.
    const hit = await cache.match(key) || (req.mode === 'navigate' && await cache.match(new URL('index.html', self.registration.scope).href));
    if (hit) return hit;
    throw e;
  }
}

function versionOf(res) {
  return (res.headers.get('content-length') || '') + '|' + (res.headers.get('last-modified') || '');
}

// The loader comes first (index.html loads it before the engine). Decide here whether the cached
// pair is still current, so the loader and the .data never come from two different builds.
async function dataLoader(req) {
  const cache = await caches.open(DATA);
  let serverVer = null;
  try {
    const head = await fetchWithTimeout(DATA_BIN, { method: 'HEAD', cache: 'no-store' });
    if (head.ok) serverVer = versionOf(head);
  } catch (e) {}                                     // unreachable → use what we have

  const cachedVerRes = await cache.match(DATA_VER);
  const cachedVer = cachedVerRes ? await cachedVerRes.text() : null;
  const cachedJs = await cache.match(DATA_JS);

  if (serverVer === null || serverVer === cachedVer) {
    if (cachedJs) return cachedJs;
  } else {
    await cache.delete(DATA_BIN);                    // new package on the server
    await cache.delete(DATA_VER);
    await cache.delete(DATA_JS);
  }
  const res = await fetch(req.url, { cache: 'no-store' });
  if (!res.ok) return res;
  const copy = await rewrap(res);
  await cache.put(DATA_JS, copy.clone());
  return copy;
}

// Stream the big package to the page and to the cache at the same time (no extra copy in memory).
// The version is written only once the whole package is stored, so an aborted download is retried.
async function dataPackage(req, event) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(DATA_BIN);
  if (hit) return hit;
  const res = await fetch(req.url, { cache: 'no-store' });
  if (!res.ok || !res.body) return res;
  const [toPage, toCache] = res.body.tee();
  const ver = versionOf(res);
  event.waitUntil((async () => {
    try {
      await cache.put(DATA_BIN, await rewrap(res, toCache));
      await cache.put(DATA_VER, new Response(ver));
    } catch (e) {
      await cache.delete(DATA_BIN);
    }
  })());
  return rewrap(res, toPage);
}
