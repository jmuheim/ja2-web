// Offline support for a self-hosted ja2-web (e.g. an iPad reaching the Mac over Tailscale).
//
//  • e/<hash>/*            engine, content-versioned → cache-first, kept forever.
//  • ja2-gamedata.{js,data} the game data pair. Cached together and versioned by the .data's
//                          Content-Length + Last-Modified: when the server is reachable and has a
//                          different package, both are dropped and fetched again; when it is not
//                          reachable, the cached pair is used. The .data is fetched and cached in
//                          32 MB Range parts, streamed to the page as they arrive: only one part is
//                          ever held here (WebKit buffers a whole body on cache.put), and an
//                          interrupted download resumes at the first missing part. ?from=N starts
//                          the stream at byte N, for a page whose download broke.
//  • everything else       network-first with a short timeout, cache as fallback (pages, settings).
//
// Responses are re-wrapped without Content-Encoding/-Length (server.py serves .gz siblings), and
// keep COOP/COEP/CORP so a page served from the cache is still crossOriginIsolated (threads).
// index.html?nosw unregisters this worker and deletes its caches.

const SHELL = 'ja2-shell-v1';
const DATA = 'ja2-data-v2';
// The page's own scripts and styles, in the order index.html loads them (tests/suite-engine.js compares).
const PAGE_FILES = ['style.css', 'boot.js', 'side-panel.js', 'layout.js', 'hosts.js', 'resolution.js', 'own-data.js', 'cloud.js',
                    'saves.js', 'options.js', 'engine.js', 'data-package.js'].map((f) => 'page/' + f);
const SHELL_FILES = ['index.html', 'controls.js', 'settings.html', 'manifest.webmanifest', 'data-worker.js', 'guide.js', 'guide.json', ...PAGE_FILES];
const DATA_JS = new URL('ja2-gamedata.js', self.registration.scope).href;
const DATA_BIN = new URL('ja2-gamedata.data', self.registration.scope).href;
const DATA_VER = new URL('ja2-gamedata.version', self.registration.scope).href;
const TIMEOUT_MS = 4000;
const NAV_TIMEOUT_MS = 10000;   // page loads: a waking Tailscale tunnel can take several seconds
const PART = 32 * 1024 * 1024;
const PART_TRIES = 3;
const STALL_MS = 15000;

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
  if (url.pathname.startsWith('/api/') || url.pathname.includes('/ja2-saves/') || req.headers.has('range')) return;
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

function fetchWithTimeout(input, init, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || TIMEOUT_MS);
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

// iOS keeps a web app's connections across suspension; after resume the first request on such a dead
// connection fails at once, which looked like "offline" and served the cached page. A failure that
// fast is retried (twice, briefly) before falling back; a real timeout or a second slow failure is not.
async function fetchRetryFast(url, ms) {
  for (let t = 0; ; t++) {
    const t0 = Date.now();
    try { return await fetchWithTimeout(url, { cache: 'no-store' }, ms); }
    catch (e) {
      if (t >= 2 || Date.now() - t0 > 1500) throw e;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

async function networkFirst(req, key) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetchRetryFast(req.url, req.mode === 'navigate' ? NAV_TIMEOUT_MS : TIMEOUT_MS);
    // A 5xx is a gateway without server.py behind it (tailscale serve answers 502 while the Mac is
    // awake but the server is not running): as good as offline, so the cached copy wins.
    if (res.status >= 500) throw new Error('HTTP ' + res.status);
    if (!res.ok) return res;
    const copy = await rewrap(res);
    await cache.put(key, copy.clone());
    return copy;
  } catch (e) {
    // Offline. The bare root is the launcher, which can't do anything offline: start the game. Only
    // there: index.html under any other path (e.g. tests/) resolves its relative URLs wrongly.
    const root = req.mode === 'navigate' && (key === self.registration.scope || key === new URL('launcher.html', self.registration.scope).href);
    const hit = await cache.match(key) || (root && await cache.match(new URL('index.html', self.registration.scope).href));
    if (hit) return hit;
    throw e;
  }
}

function versionOf(res) {
  return (res.headers.get('content-length') || '') + '|' + (res.headers.get('last-modified') || '');
}

// The loader comes first (page/data-package.js loads it before the engine). Decide here whether the cached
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
    await cache.delete(DATA_VER);                    // new package on the server (or none complete)
    await cache.delete(DATA_JS);
    await deleteParts(cache, serverVer);             // keep parts of the current one: resume
  }
  const res = await fetch(req.url, { cache: 'no-store' });
  if (!res.ok) return res;
  const copy = await rewrap(res);
  await cache.put(DATA_JS, copy.clone());
  return copy;
}

function partKey(ver, i) {
  return DATA_BIN + '?v=' + encodeURIComponent(ver) + '&part=' + i;
}

// Remove cached parts of every package version except `keep`.
async function deleteParts(cache, keep) {
  for (const req of await cache.keys()) {
    const u = new URL(req.url);
    if (u.origin + u.pathname === DATA_BIN && u.searchParams.get('v') !== keep) await cache.delete(req);
  }
}

// Download part i, handing each network chunk to `emit` as it arrives (smooth progress on the
// page) and returning all chunks for the cache once the part is complete. A retry resumes at the
// first byte not yet received, since the page already has everything before it. A connection that
// stops delivering is given up after STALL_MS: on a phone a dead Wi-Fi connection can stall without
// ever failing. Only tries without progress count. `stop` aborts it when the page gave up the stream.
async function fetchPart(ver, total, i, emit, stop) {
  const start = i * PART, end = Math.min(total, start + PART) - 1;
  const lastMod = ver.slice(ver.indexOf('|') + 1);
  const chunks = [];
  let got = 0, err;
  for (let t = 0; t < PART_TRIES; t++) {
    const ctl = new AbortController(), before = got;
    let timer;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), STALL_MS); };
    const onStop = () => ctl.abort();
    stop.addEventListener('abort', onStop);
    try {
      if (stop.aborted) throw new Error('part ' + i + ': stream cancelled');
      arm();
      const res = await fetch(DATA_BIN, { headers: { Range: 'bytes=' + (start + got) + '-' + end }, cache: 'no-store', signal: ctl.signal });
      if (res.status !== 206) throw new Error('part ' + i + ': HTTP ' + res.status);
      const lm = res.headers.get('last-modified');
      if ((lm && lm !== lastMod) || !(res.headers.get('content-range') || '').endsWith('/' + total))
        throw new Error('package changed on the server during download - reload');
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        arm();
        if (got + value.byteLength > end - start + 1) throw new Error('part ' + i + ': too long');
        chunks.push(value);
        got += value.byteLength;
        emit(value);
      }
      if (got !== end - start + 1) throw new Error('part ' + i + ': short read');
      return chunks;
    } catch (e) {
      err = e;
      if (stop.aborted || /changed on the server|too long/.test(e.message)) break;
      if (got > before) t = -1;
      await new Promise((r) => setTimeout(r, 1000 * Math.max(1, t + 1)));
    } finally {
      clearTimeout(timer);
      stop.removeEventListener('abort', onStop);
    }
  }
  throw err;
}

// Serve the package as one stream assembled from cached parts, fetching missing ones on the way.
// ?from=N starts the stream at byte N (X-Ja2-From says so): the page asks for the rest when its
// download broke, and keeps what it has.
async function dataPackage(req, event) {
  const from = Math.max(0, Math.floor(+new URL(req.url).searchParams.get('from') || 0));
  const cache = await caches.open(DATA);
  const verRes = await cache.match(DATA_VER);
  let ver = verRes ? await verRes.text() : null;     // set only once every part is cached
  if (!ver) {
    let head;
    try { head = await fetchWithTimeout(DATA_BIN, { method: 'HEAD', cache: 'no-store' }); }
    catch (e) { return new Response('ja2-gamedata.data: offline and not cached yet', { status: 503 }); }
    if (!head.ok) return head;
    ver = versionOf(head);
  }
  const total = +ver.slice(0, ver.indexOf('|'));
  if (!total) return fetch(req.url, { cache: 'no-store' });   // no size known: plain download
  if (from >= total) return new Response('bad offset', { status: 416 });
  const parts = Math.ceil(total / PART);
  let i = Math.floor(from / PART), skip = from - i * PART, finish;
  const stop = new AbortController();
  event.waitUntil(new Promise((r) => { finish = r; }));   // keep the worker alive while streaming
  // Drop the first `skip` bytes (the page has them already) and anything after the page gave up.
  // Says whether it passed anything on.
  const emit = (ctl, c) => {
    if (stop.signal.aborted) return false;
    if (skip >= c.byteLength) { skip -= c.byteLength; return false; }
    ctl.enqueue(skip ? c.subarray(skip) : c);
    skip = 0;
    return true;
  };
  // A cached part is passed on chunk by chunk as the page reads, never read whole: on the iPad,
  // after a reload, reading a 32 MB part into one buffer failed with "Out of memory" and the start
  // stopped there for good. Only a part of the wrong size is dropped, to be downloaded again.
  let cur = null;                                    // the cached part being streamed: {reader, n}
  async function partDone(ctl) {
    if (++i < parts) return false;
    // A stream that started late may not have cached the parts before it.
    if (await allParts(cache, ver, parts)) {
      await cache.put(DATA_VER, new Response(ver));
      await deleteParts(cache, ver);
      await cache.delete(DATA_BIN);                  // single-entry layout of older versions
    } else tellPages('not every part is in the cache yet');
    ctl.close();
    finish();
    return true;
  }
  // One step; true once it passed bytes on or closed the stream.
  async function step(ctl) {
    const key = partKey(ver, i), size = Math.min(total, (i + 1) * PART) - i * PART;
    if (!cur) {
      const hit = await cache.match(key);
      if (!hit) {
        let sent = false;
        const chunks = await fetchPart(ver, total, i, (c) => { sent = emit(ctl, c) || sent; }, stop.signal);
        await cache.put(key, new Response(new Blob(chunks)));
        return await partDone(ctl) || sent;
      }
      cur = { reader: hit.body.getReader(), n: 0 };
    }
    const { done, value } = await cur.reader.read();
    if (!done) { cur.n += value.byteLength; return emit(ctl, value); }
    const n = cur.n;
    cur = null;
    if (n !== size) {
      await cache.delete(key);
      throw new Error('cached part ' + i + ' had ' + n + ' bytes instead of ' + size + ', dropped');
    }
    return partDone(ctl);
  }

  const body = new ReadableStream({
    async pull(ctl) {
      try {
        while (!(await step(ctl)));
      } catch (e) {
        console.warn('[sw] ja2-gamedata.data:', e);
        if (!stop.signal.aborted) tellPages('part ' + i + ': ' + (e && e.name ? e.name + ' ' : '') + (e && e.message || e));
        if (cur) { cur.reader.cancel().catch(() => {}); cur = null; }
        ctl.error(e);
        finish();
      }
    },
    cancel() {
      stop.abort();
      if (cur) { cur.reader.cancel().catch(() => {}); cur = null; }
      finish();
    },
  }, { highWaterMark: 0 });

  const headers = new Headers({
    'Content-Type': 'application/octet-stream',
    'Content-Length': String(total - from),
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Ja2-From': String(from),
    'X-Ja2-Version': ver,
  });
  return new Response(body, { status: 200, headers });
}

// The page shows this in its version line: the iPhone has no console.
function tellPages(msg) {
  self.clients.matchAll({ type: 'window' })
    .then((cs) => cs.forEach((c) => c.postMessage({ ja2sw: msg })))
    .catch(() => {});
}

async function allParts(cache, ver, parts) {
  const have = new Set((await cache.keys()).map((r) => r.url));
  for (let k = 0; k < parts; k++) if (!have.has(partKey(ver, k))) return false;
  return true;
}
