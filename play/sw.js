// Offline support for a self-hosted ja2-web (e.g. an iPad reaching the Mac over Tailscale).
//
//  • e/<hash>/*            engine, content-versioned → cache-first, kept as long as a set of the page's
//                          files needs it (dropEngines).
//  • ja2-gamedata.{js,data} the game data pair. Cached together and versioned by the .data's
//                          Content-Length + Last-Modified: when the server is reachable and has a
//                          different package, both are dropped and fetched again; when it is not
//                          reachable, the cached pair is used. The .data is fetched and cached in
//                          32 MB Range parts, streamed to the page as they arrive: only one part is
//                          ever held here (WebKit buffers a whole body on cache.put), and an
//                          interrupted download resumes at the first missing part. ?from=N starts
//                          the stream at byte N, for a page whose download broke.
//  • the page's files      index.html, the page/ files and guide.js it loads, controls.js, the two
//                          workers, guide.json and releases.json: one set, always of one version.
//                          Opening index.html asks the server for all of them; a set replaces the last
//                          one only when every file is there, otherwise the last complete one starts.
//                          A set with a new release waits until the player has said yes to it. See "The
//                          page's files" below. ?live on a file asks the server directly (?dev, tests).
//  • everything else       network-first with a short timeout, cache as fallback (settings,
//                          data-manifests.json).
//
// Responses are re-wrapped without Content-Encoding/-Length (server.py serves .gz siblings), and
// keep COOP/COEP/CORP so a page served from the cache is still crossOriginIsolated (threads).
// index.html?nosw unregisters this worker and deletes its caches.

const SHELL = 'ja2-shell-v2';
const DATA = 'ja2-data-v2';
const ROOT = self.registration.scope;
const INDEX = new URL('index.html', ROOT).href;
const LAUNCHER = new URL('launcher.html', ROOT).href;
const SETS = new URL('page-sets', ROOT).href;           // the one cache entry with the sets
const RELEASES = 'releases.json';
const SET_EXTRA = ['controls.js', 'data-worker.js', 'import-worker.js', 'guide.json', RELEASES];    // in the set, but not in a tag of index.html
const OTHER_FILES = ['settings.html', 'manifest.webmanifest', 'data-manifests.json'];
const ENGINE_FILES = ['ja2.js', 'ja2.wasm', 'ja2.data'];
const DATA_JS = new URL('ja2-gamedata.js', self.registration.scope).href;
const DATA_BIN = new URL('ja2-gamedata.data', self.registration.scope).href;
const DATA_VER = new URL('ja2-gamedata.version', self.registration.scope).href;
const TIMEOUT_MS = 4000;
const NAV_TIMEOUT_MS = 10000;   // page loads: a waking Tailscale tunnel can take several seconds
const SET_TIMEOUT_MS = 60000;   // a whole set; the start waits for it only NAV_TIMEOUT_MS
const PART = 32 * 1024 * 1024;
const PART_TRIES = 3;
const STALL_MS = 15000;

// Without a complete set the install fails: the worker before this one and its files stay in charge.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await updateSets();
    const cache = await caches.open(SHELL);
    for (const f of OTHER_FILES) {
      try {
        const res = await fetch(f, { cache: 'no-store' });
        if (res.ok) await cache.put(new URL(f, ROOT).href, await rewrap(res));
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
  if (url.pathname.endsWith('.mp4') || url.pathname.endsWith('/sw.js') || url.searchParams.has('live')) return;

  const key = url.origin + url.pathname;
  if (/\/e\/[^/]+\//.test(url.pathname)) event.respondWith(cacheFirst(req, key));
  else if (key === DATA_JS) event.respondWith(dataLoader(req));
  else if (key === DATA_BIN) event.respondWith(dataPackage(req, event));
  else if (req.mode !== 'navigate') event.respondWith(pageFile(event, key));
  else if (key === INDEX) event.respondWith(startPage(event));
  else if (key === ROOT || key === LAUNCHER) event.respondWith(rootPage(event, key));
  else event.respondWith(networkFirst(req, key));
});

// Copy a response with a body we can store and replay: drop the transfer encoding headers (the body
// is already decoded), keep everything else (COOP/COEP/CORP, Content-Type, Last-Modified).
async function rewrap(res, body) {
  const headers = plainHeaders(res);
  return new Response(body === undefined ? await res.arrayBuffer() : body,
                      { status: res.status, statusText: res.statusText, headers });
}

function plainHeaders(res) {
  const headers = new Headers(res.headers);
  if (headers.has('content-encoding')) { headers.delete('content-encoding'); headers.delete('content-length'); }
  headers.delete('vary');
  return headers;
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
async function fetchRetryFast(url, ms, init) {
  for (let t = 0; ; t++) {
    const t0 = Date.now();
    try { return await fetchWithTimeout(url, Object.assign({ cache: 'no-store' }, init), ms); }
    catch (e) {
      if (t >= 2 || Date.now() - t0 > 1500) throw e;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

// `info.cached` says that the answer is the cached copy.
async function networkFirst(req, key, info) {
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
    const hit = await cache.match(key);
    if (!hit) throw e;
    if (info) info.cached = true;
    return hit;
  }
}

// ---- The page's files ----------------------------------------------------------------------------
// They share globals, so a start must never mix two versions. They are kept as sets:
//   { id, engine, files: { 'page/boot.js': { headers, body, modified, size }, … } }
// All sets are in ONE cache entry, { current, sets: [newest, …] }: the cache writes an entry whole or
// not at all, but has no way to replace several entries together. `current` is the set of the page that
// started last; its later requests (controls.js, data-worker.js) come from the same set, also when a
// newer one has arrived since. decisions/2026-12-29-page-files-as-one-set.md.
//
// An update with a new release (releases.json) is the player's choice: the set of before starts, and its
// page gets the news in __ja2Update and asks (page/whats-new.js). On a yes it sends 'ja2-update', which notes
// the release as `wanted` in the entry, and the next start takes it. This worker is always the server's, also
// under a page that is several releases old: what the two say to each other has to stay as it is.
// decisions/2026-12-30-whats-new-and-ask-before-an-update.md.

const pages = new Map();        // client id → its set, for two tabs that started with different ones
let live = null;                // the current set
let problem = null;             // why the newest version did not start; the page asks for it
let queue = Promise.resolve();  // changes to the entry, one after the other

async function readSets() {
  try {
    const res = await (await caches.open(SHELL)).match(SETS);
    return res ? await res.json() : null;
  } catch (e) { return null; }
}

function changeSets(change) {
  const run = queue.then(async () => {
    const s = await readSets() || { current: null, sets: [] };
    change(s);
    if (!s.current) s.current = s.sets[0].id;
    // Keep the newest, the current one, and the newest that can start without network.
    const keep = [];
    let startable = false;
    for (const set of s.sets) {
      const cached = await engineCached(set);
      if (set === s.sets[0] || set.id === s.current || (cached && !startable)) keep.push(set);
      startable = startable || cached;
    }
    s.sets = keep;
    await (await caches.open(SHELL)).put(SETS, new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json' } }));
    await dropEngines(keep).catch(() => {});
  });
  queue = run.catch(() => {});
  return run;
}

// The engine is cached when the page asks for it, after the set. Until then a start without network
// needs the set before.
async function engineCached(set) {
  if (!set.engine) return true;
  const cache = await caches.open(DATA);
  for (const f of ENGINE_FILES) if (!await cache.match(new URL('e/' + set.engine + '/' + f, ROOT).href)) return false;
  return true;
}

// Remove the engines none of these sets starts, 14 MB each. Only after the sets are stored: until then the ones
// of before are in charge. A set that does not say which engine it needs: all stay.
// decisions/2026-12-31-old-engines-leave-the-device.md.
async function dropEngines(sets) {
  if (sets.some((set) => !set.engine)) return;
  const cache = await caches.open(DATA);
  for (const { url } of await cache.keys()) {
    const engine = url.startsWith(ROOT + 'e/') && url.slice(ROOT.length + 2).split('/')[0];
    if (engine && !sets.some((set) => set.engine === engine)) await cache.delete(url);
  }
}

// One file from the server, or `old` when the server still has the same one. Compared for equality, not
// with If-Modified-Since: a restored older file has an older date.
async function loadFile(f, old, signal) {
  const url = new URL(f, ROOT).href;
  if (old && old.modified) {
    const head = await fetchRetryFast(url, 0, { method: 'HEAD', signal });
    if (head.ok && sameFile(old, markOf(plainHeaders(head)))) return old;
  }
  const res = await fetchRetryFast(url, 0, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const headers = plainHeaders(res);
  return { ...markOf(headers), headers: [...headers].filter(([k]) => k !== 'content-length'), body: await res.text() };
}

// What tells one version of a file from another. server.py says its size; a server that packs the files on the
// way (the public site) does not, but sends an ETag, which Apache makes of size and date. What only one of the
// two has is not compared, so that the date alone has to do where there is neither.
function markOf(headers) {
  return { modified: headers.get('last-modified'), size: headers.get('content-length'), tag: headers.get('etag') };
}
function sameFile(a, b) {
  return a.modified === b.modified && ['size', 'tag'].every((k) => !a[k] || !b[k] || a[k] === b[k]);
}

// What index.html loads, read from its tags: a new file in page/ needs no entry here.
function filesOf(html) {
  const tags = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([\w./-]+)"/g)].map((m) => m[1]);
  return [...new Set([...tags, ...SET_EXTRA])];
}

// The server's version as a complete set, or `have` when that still is the server's version. Throws when
// a file is missing.
async function loadSet(have) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), SET_TIMEOUT_MS), files = {};
  const load = async (f) => {
    try { files[f] = await loadFile(f, have && have.files[f], ctl.signal); }
    catch (e) { throw new Error(f + ' (' + (e && e.message || e) + ')'); }
  };
  try {
    await load('index.html');                        // fails: offline
    try { await Promise.all(filesOf(files['index.html'].body).map(load)); }
    catch (e) { problem = 'newer version not complete: ' + e.message; throw e; }
  } finally { clearTimeout(timer); ctl.abort(); }    // after a failure the other files are no use
  problem = null;
  const names = Object.keys(files);
  if (have && names.length === Object.keys(have.files).length && names.every((f) => files[f] === have.files[f])) return have;
  const engine = /\|\|\s*"([0-9a-f]{12})"/.exec(files['index.html'].body);   // __ENGINE_VER, as in tests/run.html
  return { id: Date.now() + '-' + Math.random().toString(36).slice(2, 8), engine: engine && engine[1], files };
}

// Look for a new version on the server and keep it once it is complete. True when there was one.
async function updateSets() {
  const s = await readSets(), have = s && s.sets[0], set = await loadSet(have);
  if (set === have) return false;
  await changeSets((now) => { now.sets.unshift(set); });
  return true;
}

// index.html is opened. One question to the server decides for all files; the page's other requests are
// then answered from the set without network. A server too slow for NAV_TIMEOUT_MS goes on loading in
// the background, for the next start.
async function startPage(event, offline) {
  let online = false, answered = false;
  problem = null;
  if (!offline) {
    const update = updateSets();
    event.waitUntil(update.then((added) => { if (added && answered) tellPages('newer version loaded, reload to start it'); }, () => {}));
    let timer;
    online = await Promise.race([update.then(() => true, () => false),
                                 new Promise((r) => { timer = setTimeout(() => r(false), NAV_TIMEOUT_MS); })]);
    clearTimeout(timer);
  }
  const s = await readSets();
  if (!s) return fetch(event.request);               // the cache was emptied
  const before = s.sets.find((x) => x.id === s.current);
  let set = s.sets[0], older = false, news = [];
  // ?autoplay (tests) and ?dev start the newest without a question.
  if (before && before !== set && !/[?&](autoplay|dev)\b/.test(new URL(event.request.url).search) && await engineCached(before)) news = newReleases(before, set);
  if (news.length && news[0].version !== s.wanted) {
    if (!online && !await engineCached(set)) news = [];   // could not start now: no question
    set = before;
  } else if (!online) {
    for (const x of s.sets) if (await engineCached(x)) { set = x; break; }
    older = set !== s.sets[0];
    if (older) problem = 'this is the cached version';
  }
  if (set !== before) news = [];
  live = set;
  if (event.resultingClientId) {
    pages.set(event.resultingClientId, set);
    if (pages.size > 4) pages.delete(pages.keys().next().value);
  }
  if (s.current !== set.id) await changeSets((now) => { now.current = set.id; }).catch(() => {});
  answered = true;
  const index = set.files['index.html'];
  // The page then asks the player: try again, or start this cached version (askOlder, page/data-package.js);
  // or: update, or not (page/whats-new.js).
  const tell = older ? '__ja2NewerIncomplete = true' : news.length ? '__ja2Update = ' + JSON.stringify(news).replace(/</g, '\\u003c') : '';
  return fileResponse(tell ? { headers: index.headers, body: index.body.replace('<head>', () => '<head><script>var ' + tell + ';</script>') } : index);
}

// The releases in set `to` that set `from` does not know, the newest first. None when one of them has no
// list of releases, or a damaged one: then the update starts by itself.
function newReleases(from, to) {
  try {
    const [had, has] = [from, to].map((set) => JSON.parse(set.files[RELEASES].body));
    return has.filter((r) => !had.some((h) => h.version === r.version));
  } catch (e) { return []; }
}

// The bare root is the launcher, which can't do anything offline: start the game. Only there:
// index.html under any other path (e.g. tests/) resolves its relative URLs wrongly. A server without the
// launcher (OPENMW_LAUNCHER=0) sends the game itself, and that must come from the set. The launcher's own
// script tags therefore say "./page/" (launcher.html).
async function rootPage(event, key) {
  const info = {};
  let res;
  try { res = await networkFirst(event.request, key, info); }
  catch (e) { return startPage(event, true); }
  return /<script src="page\//.test(await res.clone().text()) ? startPage(event, info.cached) : res;
}

// What a page asks for: from its set, or like every other file.
async function pageFile(event, key) {
  const set = pages.get(event.clientId) || live || await currentSet();
  const file = set && key !== INDEX && key.startsWith(ROOT) && set.files[key.slice(ROOT.length)];
  return file ? fileResponse(file) : networkFirst(event.request, key);
}

// After a restart of the worker, or when a new one takes over a running page.
async function currentSet() {
  const s = await readSets();
  return live = s && (s.sets.find((x) => x.id === s.current) || s.sets[0]);
}

function fileResponse(file) {
  return new Response(file.body, { status: 200, headers: file.headers });
}

self.addEventListener('message', (event) => {
  if (event.data === 'ja2-problem?' && problem && event.source) event.source.postMessage({ ja2sw: problem });
  // The player wants the newest release. The answer goes to the port the page sent along.
  if (event.data === 'ja2-update') {
    event.waitUntil(changeSets((now) => { now.wanted = JSON.parse(now.sets[0].files[RELEASES].body)[0].version; })
      .then(() => event.ports[0].postMessage(true), () => event.ports[0].postMessage(false)));
  }
});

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
