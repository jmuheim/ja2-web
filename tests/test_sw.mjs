// The page's files as one set (sw.js), with a simulated server, cache and clock: broken and slow
// updates, starts without network, two versions at once. Run: node --test tests/test_sw.mjs
// Nothing is downloaded and no browser is needed. decisions/2026-12-29-page-files-as-one-set.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../play/', import.meta.url);
const source = fs.readFileSync(new URL('sw.js', dir), 'utf8');
const ROOT = 'https://mac.test/';
const SPEED = 100;                       // the worker's clock runs this much faster
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const E1 = 'aaaaaaaaaaaa', E2 = 'bbbbbbbbbbbb';

// Version v of the site: every file says which version it is from. extra: more files of the page. releases: the
// numbers in releases.json, the newest first.
function site(v, engine, extra, releases) {
  const files = ['guide.js', 'page/style.css', 'page/boot.js', 'page/engine.js', ...(extra || [])];
  const out = {};
  const put = (f, body) => { out[f] = { body, modified: new Date(Date.UTC(2026, 0, v)).toUTCString() }; };
  put('index.html', '<!-- v' + v + ' --><head><link rel="stylesheet" href="page/style.css">' +
    files.filter((f) => f.endsWith('.js')).map((f) => '<script src="' + f + '"></script>').join('') +
    '<script>var __ENGINE_VER = x || "' + (engine || E1) + '";</script>');
  for (const f of [...files, 'controls.js', 'data-worker.js', 'import-worker.js', 'settings.html', 'manifest.webmanifest', 'guide.json']) put(f, f + ' v' + v);
  put('releases.json', JSON.stringify((releases || [1]).map((n) => ({ version: n, date: '2026-01-01', new: ['<b>' + n + ' $&'], fixed: [] }))));
  out['launcher.html'] = out[''] = { body: 'launcher', modified: out['index.html'].modified };
  return out;
}

class Net {
  constructor(files) { this.files = files; this.mode = 'on'; this.bad = {}; this.log = []; }
  async fetch(input, init = {}) {
    const url = new URL(typeof input === 'string' ? input : input.url, ROOT), f = url.pathname.slice(1), method = init.method || 'GET';
    this.log.push(method + ' ' + f);
    const signal = init.signal, bad = this.bad[f] || this.mode;
    const hang = (ms) => new Promise((res, rej) => {
      const stop = () => rej(new Error('aborted'));
      if (signal && signal.aborted) return stop();
      if (signal) signal.addEventListener('abort', stop);
      if (ms) setTimeout(res, ms);
    });
    if (bad === 'off') throw new TypeError('Failed to fetch');
    if (bad === 'hang') await hang();
    if (typeof bad === 'number' && bad < 400) await hang(bad);           // slow, in real ms
    else if (typeof bad === 'number') return new Response('', { status: bad });
    const file = this.files[f];
    if (!file) return new Response('', { status: 404 });
    // server.py says how long a file is. The public site packs it and does not; its ETag is made of size and date.
    const size = this.packed ? { 'Content-Encoding': 'gzip', ...(this.packed === 'etag' ? { ETag: 'W/"' + file.body.length.toString(16) + '-' + Date.parse(file.modified).toString(16) + '"' } : {}) }
      : { 'Content-Length': String(file.body.length) };
    return new Response(method === 'HEAD' ? null : file.body, { status: 200, headers: {
      'Last-Modified': file.modified, ...size, 'Content-Type': 'text/plain', 'Cross-Origin-Embedder-Policy': 'require-corp' } });
  }
}

class Caches {
  constructor() { this.all = new Map(); this.full = false; }
  async open(name) {
    if (!this.all.has(name)) this.all.set(name, new Map());
    const m = this.all.get(name), key = (k) => typeof k === 'string' ? new URL(k, ROOT).href : k.url;
    return {
      match: async (k) => { const r = m.get(key(k)); return r && r.clone(); },
      put: async (k, r) => { if (this.full) throw new Error('QuotaExceededError'); const b = await r.arrayBuffer(); m.set(key(k), new Response(b, { status: r.status, headers: r.headers })); },
      delete: async (k) => { if (this.stuck) throw new Error('InvalidStateError'); return m.delete(key(k)); },
      keys: async () => [...m.keys()].map((url) => ({ url })),
    };
  }
  async keys() { return [...this.all.keys()]; }
  async delete(name) { return this.all.delete(name); }
  async addEngine(hash) { const c = await this.open('ja2-data-v2'); for (const f of ['ja2.js', 'ja2.wasm', 'ja2.data']) await c.put('e/' + hash + '/' + f, new Response('x')); }
}

class Worker {
  constructor(net, caches) {
    this.handlers = {}; this.told = []; this.waits = []; this.net = net; this.caches = caches;
    const t0 = performance.now(), now = Date.now();
    const self = { registration: { scope: ROOT }, location: new URL(ROOT + 'sw.js'), skipWaiting: async () => {},
      clients: { claim: async () => {}, matchAll: async () => [{ postMessage: (m) => this.told.push(m.ja2sw) }] },
      addEventListener: (type, fn) => { this.handlers[type] = fn; } };
    vm.runInNewContext(source, { self, caches, fetch: (i, o) => net.fetch(i, o), URL, Headers, Response, Blob, ReadableStream, AbortController, console,
      setTimeout: (fn, ms) => setTimeout(fn, (ms || 0) / SPEED), clearTimeout,
      Date: { now: () => now + (performance.now() - t0) * SPEED } });
  }
  async event(type, e) { const waits = []; this.handlers[type](Object.assign({ waitUntil: (p) => waits.push(p) }, e)); await Promise.all(waits); }
  async install() { await this.event('install'); await this.event('activate'); }
  // The answer to a request, or 'network' when the worker leaves it to the browser.
  async answer(path, opts = {}) {
    let answer = 'network';
    const req = { url: ROOT + path, method: 'GET', mode: opts.navigate ? 'navigate' : 'no-cors', headers: new Headers() };
    this.handlers.fetch({ request: req, clientId: opts.client || '', resultingClientId: opts.navigate ? opts.client || '' : '',
      respondWith: (p) => { answer = p; }, waitUntil: (p) => this.waits.push(p) });
    return answer;
  }
  async get(path, opts) {
    const res = await this.answer(path, opts);
    return res === 'network' ? res : res.text();
  }
  // Open the game: the versions of all its files, in one list without doubles.
  async start(client, path = 'index.html') {
    const html = await this.get(path, { navigate: true, client });
    const versions = new Set([/<!-- v(\d+)/.exec(html)[1]]);
    for (const m of [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((x) => x[1]).concat('controls.js', 'data-worker.js', 'import-worker.js', 'guide.json'))
      versions.add((await this.get(m, { client })).split(' v')[1]);
    return [...versions].join();
  }
  // The releases the page would ask about (__ja2Update), or null.
  async news(client = 'x', path = 'index.html') {
    const m = /<head><script>var __ja2Update = (.*?);<\/script>/.exec(await this.get(path, { navigate: true, client }));
    return m && JSON.parse(m[1]).map((r) => r.version).join();
  }
  // The player's yes: whether the worker has noted it.
  async update() { let said = null; await this.event('message', { data: 'ja2-update', ports: [{ postMessage: (m) => { said = m; } }] }); return said; }
  // What the worker still does after its answers.
  get background() { return Promise.all(this.waits); }
  async problem() { let got = null; await this.event('message', { data: 'ja2-problem?', source: { postMessage: (m) => { got = m.ja2sw; } } }); return got; }
}

// page/data-package.js in a page whose requests go through the worker, without an imported game: what
// the loading screen says, and whether it asks for the player's own ZIP (page/own-zip.js).
async function loadingScreen(sw) {
  const els = {}, asked = [], location = { search: '', href: 'index.html' };
  const el = (id) => els[id] || (els[id] = { textContent: '', style: {}, classList: { add() {}, remove() {} }, addEventListener() {} });
  const page = { __ja2Missing: [], __ENGINE_VER: E1, isSecureContext: true, navigator: {}, location, AbortController, console,
    document: { lastModified: new Date().toString(), getElementById: el, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, removeItem() {} }, statusEl: el('status'), ldStatusEl: el('ld-status'), subEl: el('substatus'),
    whatsNew: { ask: (go) => go(), version: Promise.resolve(null) },
    ownZip: { found: Promise.resolve(null), asked: () => false, wanted: () => false, choose: (o) => asked.push(Object.keys(o).join()) },
    showPlayButton: (label) => { el('ld-play').textContent = label; },
    setTimeout: (fn, ms) => setTimeout(fn, ms / SPEED), fetch: (url, init) => init && init.method === 'HEAD' ? sw.net.fetch(url, init) : sw.answer(url) };
  page.window = page.self = page;
  vm.runInNewContext(fs.readFileSync(new URL('page/data-package.js', dir), 'utf8'), page);
  await wait(200);
  return { says: el('ld-status').textContent, button: el('ld-play').textContent, asks: asked.join(' '), at: location.href };
}

async function installed(v = 1, engine = E1, packed = false) {
  const net = new Net(site(v, engine)), caches = new Caches(), sw = new Worker(net, caches);
  net.packed = packed;
  await sw.install();
  await caches.addEngine(engine);
  net.log.length = 0;
  return { net, caches, sw };
}

test('the start page is not taken for the game: no script tag as rootPage looks for', () => {
  assert.match(fs.readFileSync(new URL('index.html', dir), 'utf8'), /<script src="page\//);
  assert.doesNotMatch(fs.readFileSync(new URL('launcher.html', dir), 'utf8'), /<script src="page\//);
});

test('the set is every file index.html loads', async () => {
  const read = (f) => fs.readFileSync(new URL(f, dir), 'utf8').replace('__ENGINE_VERSION__', E1);   // as server.py and the Docker build do
  const html = read('index.html');
  const net = new Net({}), caches = new Caches();
  const add = (f) => { net.files[f] = { body: read(f), modified: 'x' }; };
  const page = fs.readdirSync(new URL('page/', dir)).filter((f) => /\.(js|css)$/.test(f)).map((f) => 'page/' + f);
  ['index.html', 'guide.js', 'controls.js', 'data-worker.js', 'import-worker.js', 'guide.json', 'releases.json', ...page].forEach(add);
  await new Worker(net, caches).install();
  const { sets } = await (await (await caches.open('ja2-shell-v2')).match('page-sets')).json();
  assert.deepEqual(Object.keys(sets[0].files).sort(), Object.keys(net.files).sort());
  page.forEach((f) => assert.ok(html.includes('"' + f + '"'), f + ' is loaded by index.html'));
  assert.match(sets[0].engine, /^[0-9a-f]{12}$/);
});

test('an unchanged version costs only HEAD requests', async () => {
  const { net, sw } = await installed();
  assert.equal(await sw.start('a'), '1');
  assert.deepEqual(net.log.filter((l) => !l.startsWith('HEAD ')), []);
});

for (const packed of ['etag', 'date only'])
  test('a server that packs the files and does not say how long they are (' + packed + '): only what changed is loaded', async () => {
    const { net, sw } = await installed(5, E1, packed);
    const loaded = () => net.log.splice(0).filter((l) => !l.startsWith('HEAD ')).sort();
    assert.equal(await sw.start('a'), '5');
    assert.deepEqual(loaded(), []);
    net.files['page/boot.js'] = site(6)['page/boot.js'];
    await sw.start('b');
    assert.deepEqual(loaded(), ['GET page/boot.js']);
    assert.equal(await sw.get('page/boot.js', { client: 'b' }), 'page/boot.js v6');
    net.files['page/boot.js'] = site(2)['page/boot.js'];       // a restored older file
    await sw.start('c');
    assert.deepEqual(loaded(), ['GET page/boot.js']);
    if (packed !== 'etag') return;
    net.files['guide.js'] = { ...net.files['guide.js'], body: 'longer, with the same date v5' };
    await sw.start('d');
    assert.deepEqual(loaded(), ['GET guide.js']);
  });

test('a set stored by the worker before this one is not loaded again', async () => {
  const { net, caches, sw } = await installed(1, E1, 'etag');
  const store = await caches.open('ja2-shell-v2'), s = await (await store.match('page-sets')).json();
  for (const f of Object.values(s.sets[0].files)) { delete f.tag; f.size = null; }      // what it noted of a packed file
  await store.put('page-sets', new Response(JSON.stringify(s)));
  assert.equal(await sw.start('a'), '1');
  assert.deepEqual(net.log.filter((l) => !l.startsWith('HEAD ')), []);
});

test('a new version starts at once, with all its files', async () => {
  const { net, sw } = await installed();
  net.files = site(2, E1, ['page/new.js']);
  assert.equal(await sw.start('a'), '2');
  net.files = site(3);                     // page/new.js is gone again
  assert.equal(await sw.start('b'), '3');
});

test('one changed file is enough, also when it is older than the one before', async () => {
  const { net, sw } = await installed(5);
  net.files['page/boot.js'] = site(2)['page/boot.js'];
  await sw.start('a');
  assert.equal(await sw.get('page/boot.js', { client: 'a' }), 'page/boot.js v2');
});

for (const [name, bad] of [['is missing on the server', 404], ['breaks off', 'off'], ['never answers', 'hang'], ['ends in a 502', 502]])
  test('an update in which one file ' + name + ' leaves the old version', async () => {
    const { net, sw } = await installed();
    net.files = site(2);
    net.bad['page/engine.js'] = bad;
    assert.equal(await sw.start('a'), '1');
    if (bad !== 'hang') assert.match(await sw.problem(), /newer version not complete: page\/engine\.js/);
    await sw.background;
    net.mode = 'off';
    assert.equal(await sw.start('b'), '1', 'also without network afterwards');
    net.mode = 'on'; net.bad = {};
    assert.equal(await sw.start('c'), '2', 'and the next try brings the new one');
    assert.equal(await sw.problem(), null);
  });

test('a cache that refuses the new set keeps the old one', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2);
  caches.full = true;
  assert.equal(await sw.start('a'), '1');
});

for (const mode of ['off', 'hang', 502])
  test('without network (' + mode + ') everything comes from the set after one question', async () => {
    const { net, sw } = await installed();
    net.mode = mode;
    const t0 = performance.now();
    assert.equal(await sw.start('a'), '1');
    assert.ok((performance.now() - t0) * SPEED < 11500, 'not longer than the one page timeout');
    assert.deepEqual([...new Set(net.log)], ['HEAD index.html', ...(mode === 502 ? ['GET index.html'] : [])]);
  });

test('a slow update: the old version starts and stays whole, the next start has the new one', async () => {
  const { net, sw } = await installed();
  net.files = site(2);
  net.bad['page/engine.js'] = 150;         // 15 s on the worker's clock, twice (HEAD, GET)
  assert.equal(await sw.start('a'), '1');
  await sw.background;
  assert.deepEqual(sw.told, ['newer version loaded, reload to start it']);
  assert.equal(await sw.get('controls.js', { client: 'a' }), 'controls.js v1', 'the running page keeps its version');
  net.mode = 'off'; net.bad = {};
  assert.equal(await sw.start('b'), '2');
});

test('a new engine that is not on the device yet: without network the version before starts', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2, E2);
  assert.equal(await sw.start('a'), '2');
  const asks = async () => /__ja2NewerIncomplete = true/.test(await sw.get('index.html', { navigate: true, client: 'x' }));
  assert.equal(await asks(), false);
  net.mode = 'off';                        // before the engine has arrived
  assert.equal(await sw.start('b'), '1');
  assert.equal(await asks(), true, 'the page asks: try again, or this version');
  assert.match(await sw.problem(), /cached version/);
  net.mode = 'on';
  assert.equal(await sw.start('c'), '2', 'try again, with the network back');
  net.mode = 'off';
  await caches.addEngine(E2);
  assert.equal(await sw.start('d'), '2');
  assert.equal(await asks(), false);
});

// decisions/2026-12-31-old-engines-leave-the-device.md
const E3 = 'cccccccccccc';
async function enginesIn(caches) {
  const urls = (await (await caches.open('ja2-data-v2')).keys()).map((k) => k.url);
  return [...new Set(urls.map((u) => (/\/e\/([^/]+)\//.exec(u) || [])[1]).filter(Boolean))].map((h) => h[0]).sort().join('');
}

test('an old engine leaves the device once no version kept there needs it', async () => {
  const { net, caches, sw } = await installed();
  const data = await caches.open('ja2-data-v2');
  for (const k of ['ja2-gamedata.js', 'ja2-gamedata.version', 'ja2-gamedata.data?v=1&part=0']) await data.put(k, new Response('x'));
  net.files = site(2, E2);
  assert.equal(await sw.start('a'), '2');
  assert.equal(await enginesIn(caches), 'a', 'the one before stays until the new one is here');
  await caches.addEngine(E2);
  net.files = site(3, E3);
  assert.equal(await sw.start('b'), '3');
  assert.equal(await enginesIn(caches), 'b', 'the first one is gone, the last that can start is not');
  net.mode = 'off';
  assert.equal(await sw.start('c'), '2', 'which starts without network');
  net.mode = 'on';
  assert.equal(await sw.start('d'), '3');
  await caches.addEngine(E3);
  net.files = site(4, E3);                 // a change to the page only
  assert.equal(await sw.start('e'), '4');
  assert.equal(await enginesIn(caches), 'c');
  assert.equal((await data.keys()).filter((k) => k.url.includes('ja2-gamedata')).length, 3, 'the game data is not touched');
});

test('the engine of a version the player stays with is kept, however many releases come', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2, E2, [], [2, 1]);
  assert.equal(await sw.start('a'), '1');
  net.files = site(3, E3, [], [3, 2, 1]);
  assert.equal(await sw.start('b'), '1');
  assert.equal(await enginesIn(caches), 'a');
  net.mode = 'off';
  assert.equal(await sw.start('c'), '1', 'and starts without network');
});

test('no engine is removed when the sets cannot be stored, or one does not say which engine it needs', async () => {
  const { net, caches, sw } = await installed();
  await caches.addEngine(E2);
  caches.full = true;
  net.files = site(2, E3);
  assert.equal(await sw.start('a'), '1');
  assert.equal(await enginesIn(caches), 'ab');
  caches.full = false;
  net.files = site(3);
  net.files['index.html'].body = net.files['index.html'].body.replace(E1, '__ENGINE_VERSION__');
  assert.equal(await sw.start('b'), '3');
  assert.equal(await enginesIn(caches), 'ab');
});

test('a cache that does not let an engine go stops neither the start nor the player\'s yes', async () => {
  const { net, caches, sw } = await installed();
  await caches.addEngine(E2);
  caches.stuck = true;
  net.files = site(2, E3, [], [2, 1]);
  assert.equal(await sw.news('a'), '2');
  assert.equal(await sw.update(), true);
  assert.equal(await sw.start('b'), '2');
});

test('two tabs with different versions each keep their own', async () => {
  const { net, sw } = await installed();
  await sw.get('index.html', { navigate: true, client: 'a' });
  net.files = site(2);
  await sw.get('index.html', { navigate: true, client: 'b' });
  assert.equal(await sw.get('page/boot.js', { client: 'a' }), 'page/boot.js v1');
  assert.equal(await sw.get('page/boot.js', { client: 'b' }), 'page/boot.js v2');
});

test('a restarted worker goes on with the version of the running page', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2);
  net.bad['page/engine.js'] = 150;
  await sw.get('index.html', { navigate: true, client: 'a' });   // starts 1, loads 2 in the background
  await sw.background;
  const again = new Worker(net, caches);
  assert.equal(await again.get('page/boot.js', { client: 'a' }), 'page/boot.js v1');
});

test('an incomplete first set: the install fails, the worker before it stays', async () => {
  const net = new Net(site(1)), caches = new Caches();
  net.bad['page/boot.js'] = 'off';
  await (await caches.open('ja2-shell-v1')).put('index.html', new Response('old'));
  await assert.rejects(new Worker(net, caches).install());
  assert.ok((await caches.keys()).includes('ja2-shell-v1'));
  net.bad = {};
  await new Worker(net, caches).install();
  assert.ok(!(await caches.keys()).includes('ja2-shell-v1'), 'and a complete one replaces it');
});

test('?live asks the server, not the set', async () => {
  const { sw } = await installed();
  assert.equal(await sw.get('controls.js?live'), 'network');
});

test('the root: the launcher online, the game offline, and never a mix without a launcher', async () => {
  const { net, sw } = await installed();
  assert.equal(await sw.get('launcher.html', { navigate: true }), 'launcher');
  net.mode = 'off';
  assert.equal(await sw.start('a', ''), '1');
  net.mode = 'on';
  net.files = site(2);
  net.files[''] = net.files['index.html'];  // OPENMW_LAUNCHER=0
  net.bad['page/boot.js'] = 404;
  assert.equal(await sw.start('b', ''), '1');
  net.bad = {};
  assert.equal(await sw.start('c', ''), '2');
});

test('no game data: only the answer that the Mac has none makes the page ask for a ZIP by itself', async () => {
  const { net, sw } = await installed();
  assert.deepEqual(await loadingScreen(sw), { says: '', button: '', asks: 'play', at: 'index.html' });
  for (const mode of ['off', 502, 503]) {
    net.mode = mode;
    assert.deepEqual(await loadingScreen(sw), { says: 'The game data is not on this device yet', button: 'Choose your own ZIP', asks: '', at: 'index.html' }, String(mode));
  }
});

test('settings.html: network first, the cached copy without network', async () => {
  const { net, sw } = await installed();
  net.files = site(2);
  assert.equal(await sw.get('settings.html', { navigate: true }), 'settings.html v2');
  net.mode = 'off';
  assert.equal(await sw.get('settings.html', { navigate: true }), 'settings.html v2');
});

// ---- A new release waits for the player's yes. decisions/2026-12-30-whats-new-and-ask-before-an-update.md ----

test('a new release: the version of before starts and asks, until the player says yes', async () => {
  const { net, sw } = await installed();
  net.files = site(2, E2, [], [3, 2, 1]);
  assert.equal(await sw.start('a'), '1');
  assert.equal(await sw.news(), '3,2', 'every release since, the newest first');
  net.mode = 'off';
  assert.equal(await sw.start('b'), '1', 'also without network');
  assert.equal(await sw.news(), null, 'which asks nothing: the new engine is not here');
  assert.equal(await sw.problem(), null);
  net.mode = 'on';
  assert.equal(await sw.news('a'), '3,2');
  assert.equal(await sw.update(), true);
  assert.equal(await sw.get('controls.js', { client: 'a' }), 'controls.js v1', 'the running page keeps its version');
  assert.equal(await sw.start('c'), '2');
  assert.equal(await sw.news(), null, 'and that is that');
});

test('the text of a release cannot break the page', async () => {
  const { net, sw } = await installed();
  net.files = site(2, E1, [], [2, 1]);
  const html = await sw.get('index.html', { navigate: true, client: 'a' });
  assert.ok(html.includes('"new":["\\u003cb>2 $&"]'), html.slice(0, 200));
});

test('changes without a new release start at once, also after a release the player did not want', async () => {
  const { net, sw } = await installed();
  net.files = site(2);
  assert.equal(await sw.news(), null);
  assert.equal(await sw.start('a'), '2');
  net.files = site(3, E1, [], [2, 1]);
  assert.equal(await sw.start('b'), '2');
  net.files = site(4, E1, [], [2, 1]);     // the same release, corrected
  assert.equal(await sw.start('c'), '2');
  assert.equal(await sw.news(), '2');
  assert.equal(await sw.update(), true);
  assert.equal(await sw.start('d'), '4');
});

test('a yes holds when the new engine does not arrive', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2, E2, [], [2, 1]);
  assert.equal(await sw.start('a'), '1');
  await sw.update();
  net.mode = 'off';
  assert.equal(await sw.start('b'), '1');
  assert.match(await sw.problem(), /cached version/, 'the page says that the new one is not complete');
  net.mode = 'on';
  assert.equal(await sw.start('c'), '2', 'without a second question');
  await caches.addEngine(E2);
  net.files = site(3, E2, [], [3, 2, 1]);
  assert.equal(await sw.news(), '3', 'the next release asks again');
});

test('no question where the version of before could not start, nor for tests and ?dev', async () => {
  const net = new Net(site(1)), caches = new Caches(), sw = new Worker(net, caches);
  await sw.install();                      // looked at, never played: no engine here
  net.files = site(2, E1, [], [2, 1]);
  assert.equal(await sw.start('a'), '2');
  await caches.addEngine(E1);
  net.files = site(3, E1, [], [3, 2, 1]);
  assert.equal(await sw.news('b', 'index.html?autoplay'), null);
  assert.equal(await sw.get('controls.js', { client: 'b' }), 'controls.js v3');
});

test('a yes that cannot be stored is answered with no', async () => {
  const { net, caches, sw } = await installed();
  net.files = site(2, E1, [], [2, 1]);
  await sw.start('a');
  caches.full = true;
  assert.equal(await sw.update(), false);
});

test('from a version without releases.json: no question', async () => {
  const { net, caches, sw } = await installed();
  const store = await caches.open('ja2-shell-v2'), s = await (await store.match('page-sets')).json();
  delete s.sets[0].files['releases.json'];
  await store.put('page-sets', new Response(JSON.stringify(s)));
  net.files = site(2, E1, [], [2, 1]);
  assert.equal(await sw.start('a'), '2');
});

test('releases.json is in order: numbers without gaps, dates, and something to say', () => {
  const list = JSON.parse(fs.readFileSync(new URL('releases.json', dir), 'utf8'));
  assert.deepEqual(list.map((r) => r.version), list.map((r, i) => list.length - i));
  for (const [i, r] of list.entries()) {
    assert.deepEqual(Object.keys(r), ['version', 'date', 'new', 'fixed']);
    assert.match(r.date, /^20\d\d-\d\d-\d\d$/);
    assert.ok(!i || r.date <= list[i - 1].date);
    assert.ok(r.new.length + r.fixed.length, 'version ' + r.version + ' says what is new');
    for (const t of [...r.new, ...r.fixed]) assert.match(t, /^[A-Z].*\.$/);
  }
});
