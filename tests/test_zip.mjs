// The player's own game from a ZIP (play/page/own-zip.js, play/import-worker.js), in the headless Chrome
// against a server.py of its own: import and start, starts without the ZIP and without network, wrong
// ZIPs, too little storage, imports that break off, the choice between ZIP and data package, and the start page.
// Run: node --test tests/test_zip.mjs. About half a minute. Needs the data package in play/, from which it makes
// a ZIP in a temporary folder, removed at the end. decisions/2026-12-16-import-own-game-zip-in-browser.md.
// JA2_SITE=1: the same against the public site as deploy/uberspace/deploy.sh builds it, behind Apache (apache.mjs).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import zlib from 'node:zlib';
import { REPO, launch } from './browser.mjs';
import { Ja2, SCREEN, sleep } from './drive.mjs';
import { checkSite, freePort, serveSite } from './apache.mjs';

const SITE = !!process.env.JA2_SITE;
const PLAY = join(REPO, 'play'), PORT = await freePort(), ORIGIN = 'http://localhost:' + PORT;
const TMP = fs.mkdtempSync(join(process.env.TMPDIR || '/tmp', 'ja2-zip-'));
const SAVE = join(REPO, 'tests/saves/c13-bar-door.sav');
const GAME_ZIP = join(TMP, 'my-game.zip');

// ---- A ZIP: entries [{name, data, deflate, …}] ----
function zip(path, entries, change = {}) {
  const fd = fs.openSync(path, 'w'), central = [];
  let at = 0;
  const write = (b) => { fs.writeSync(fd, b); at += b.length; };
  for (const e of entries) {
    const data = Buffer.from(typeof e.data === 'function' ? e.data() : e.data), name = Buffer.from(e.name);
    const packed = e.deflate ? zlib.deflateRawSync(data, { level: 1 }) : data, off = at;
    const head = (sig, size) => {
      const h = Buffer.alloc(size);
      let p = h.writeUInt32LE(sig, 0);
      if (size === 46) p = h.writeUInt16LE(20, p);
      p = h.writeUInt16LE(20, p); p = h.writeUInt16LE(e.flags || 0, p); p = h.writeUInt16LE(e.method ?? (e.deflate ? 8 : 0), p);
      p = h.writeUInt32LE(0, p); p = h.writeUInt32LE(e.crc ?? zlib.crc32(data), p);
      p = h.writeUInt32LE(packed.length, p); p = h.writeUInt32LE(data.length, p); h.writeUInt16LE(name.length, p);
      return h;
    };
    write(head(0x04034b50, 30)); write(name); write(packed);
    const c = head(0x02014b50, 46), big = Buffer.alloc(change.zip64 ? 28 : 0);
    c.writeUInt32LE(off, 42);
    if (change.zip64) {                                            // as in a ZIP over 4 GB: the real numbers in an extra field
      for (const p of [20, 24, 42]) c.writeUInt32LE(0xffffffff, p);
      c.writeUInt16LE(28, 30); big.writeUInt16LE(1, 0); big.writeUInt16LE(24, 2);
      [data.length, packed.length, off].forEach((n, i) => big.writeBigUInt64LE(BigInt(n), 4 + 8 * i));
    }
    central.push(c, name, big);
  }
  const start = at, cd = Buffer.concat(central), end = Buffer.alloc(22);
  write(cd);
  if (change.zip64) {
    const e = Buffer.alloc(76);
    e.writeUInt32LE(0x06064b50, 0); e.writeBigUInt64LE(44n, 4);
    [entries.length, entries.length, cd.length, start].forEach((n, i) => e.writeBigUInt64LE(BigInt(n), 24 + 8 * i));
    e.writeUInt32LE(0x07064b50, 56); e.writeBigUInt64LE(BigInt(at), 64); e.writeUInt32LE(1, 72);
    write(e);
  }
  end.writeUInt32LE(0x06054b50, 0);
  for (const p of [8, 10]) end.writeUInt16LE(change.zip64 ? 0xffff : entries.length, p);
  end.writeUInt32LE(change.zip64 ? 0xffffffff : cd.length, 12); end.writeUInt32LE(change.zip64 ? 0xffffffff : start, 16);
  if (!change.noEnd) write(end);
  fs.closeSync(fd);
  return path;
}
const ARCHIVES = ['ambient', 'anims', 'battlesnds', 'bigitems', 'binarydata', 'cursors', 'data', 'faces', 'fonts', 'interface', 'laptop', 'loadscreens',
                  'maps', 'mercedt', 'music', 'npc_speech', 'npcdata', 'radarmaps', 'sounds', 'speech', 'tilesets'];
// A game that can be imported but not played: archives of zeros, which pack to nothing.
const fake = (dir, sizes = {}) => ARCHIVES.map((n) => ({ name: dir + n.toUpperCase() + '.SLF', deflate: true, data: Buffer.alloc(sizes[n] ?? (n === 'maps' ? 78864275 : 1000)) }));
const file = (name, entries, change) => zip(join(TMP, name), entries, change);

// The real one, from the data package: as a player would make it, with things that do not belong to it.
function realZip() {
  const js = fs.readFileSync(join(PLAY, 'ja2-gamedata.js'), 'utf8'), fd = fs.openSync(join(PLAY, 'ja2-gamedata.data'), 'r');
  const { files } = JSON.parse(/loadPackage\((\{"files":[\s\S]*?"remote_package_size":\s*\d+\})\)/.exec(js)[1]);
  const entries = files.map((f) => ({
    name: 'Jagged Alliance 2/' + f.filename.replace('/game/gamedata/data', 'Data'), deflate: f.end - f.start < 10e6,
    data: () => { const b = Buffer.alloc(f.end - f.start); fs.readSync(fd, b, 0, b.length, f.start); return b; },
  }));
  entries.push({ name: 'Jagged Alliance 2/ja2.exe', data: 'MZ' }, { name: 'Jagged Alliance 2/Data/Intro.slf', data: 'video' },
               { name: '__MACOSX/Jagged Alliance 2/Data/._Maps.slf', data: 'x' }, { name: 'Jagged Alliance 2/Data/.DS_Store', data: 'x' });
  zip(GAME_ZIP, entries);
  fs.closeSync(fd);
  return files;
}

// ---- The server: server.py on a folder of links to play/, with or without the data package ----
let server = null;
async function serve(withPackage) {
  if (SITE) {
    server = serveSite(TMP, PORT);
    for (let i = 0; i < 50; i++) { if (await fetch(ORIGIN + '/sw.js').then((r) => r.ok, () => false)) return; await sleep(100); }
    throw new Error('Apache did not start');
  }
  const dir = join(TMP, 'site');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);
  for (const f of fs.readdirSync(PLAY)) if (!/^(ja2-saves-backup|tls-.*|\.env|__pycache__)$/.test(f) && (withPackage || !/^ja2-gamedata/.test(f))) fs.symlinkSync(join(PLAY, f), join(dir, f));
  server = spawn('python3', [join(dir, 'server.py')], { stdio: 'ignore', env: { ...process.env, PORT: String(PORT), OPENMW_LAUNCHER: '0', SAVE_DIR: join(TMP, 'saves') } });
  for (let i = 0; i < 50; i++) { if (await fetch(ORIGIN + '/sw.js').then((r) => r.ok, () => false)) return; await sleep(100); }
  throw new Error('server.py did not start');
}
async function unserve() {
  if (!server) return;
  const gone = new Promise((r) => server.once('exit', r));
  server.kill();
  await gone;
  server = null;
}

// ---- The page ----
class Site extends Ja2 {
  static async open(w = 1194, h = 834) {
    const g = new Site();
    g.opts = { w, h, touch: true, origin: ORIGIN };
    g.errors = [];
    const { browser, close } = await launch(g.opts);
    g.browser = browser; g.closeBrowser = close;
    g.page = await browser.newPage();
    g.page.on('pageerror', (e) => g.errors.push(String(e)));
    return g;
  }
  go() { return this.page.goto(ORIGIN + '/index.html?autoplay', { waitUntil: 'domcontentloaded' }); }
  // The start page (play/launcher.html), once it has looked at what is there.
  async startPage() {
    await this.page.goto(ORIGIN + '/launcher.html', { waitUntil: 'load' });
    await this.wait(() => !/^You need your own copy of Jagged Alliance 2\.$/.test(document.getElementById('how').textContent), 10000, 'the start page to know what it starts');
    return this.eval(() => ({ play: document.getElementById('play').textContent, how: document.getElementById('how').textContent,
                              zip: document.getElementById('own').getClientRects().length > 0 }));
  }
  title() { return this.eval(() => document.getElementById('ld-status').textContent); }
  detail() { return this.eval(() => document.getElementById('substatus').textContent); }
  async says(re, ms = 20000) {
    try { await this.wait((re) => new RegExp(re).test(document.getElementById('ld-status').textContent), ms, re, re.source); }
    catch (e) { assert.fail('expected ' + re + ', the page says: ' + await this.title() + ' / ' + await this.detail()); }
  }
  asks() { return this.wait(() => { const c = document.querySelector('#ld-zip .choice'); return c && c.getClientRects().length > 0; }, 20000, 'the page to ask for the ZIP'); }
  async pick(path) { await (await this.page.$('#ld-zip input')).uploadFile(path); }
  press(act) { return this.eval((a) => document.querySelector('#ld-zip [data-act="' + a + '"]').click(), act); }
  shows(act) { return this.eval((a) => document.querySelector('#ld-zip [data-act="' + a + '"]').getClientRects().length > 0, act); }
  async menu() {
    try { await this.wait(() => window.__ja2Booted && window.__ja2Screen === 15, 60000); }
    catch (e) { assert.fail('no main menu, the page says: ' + await this.title() + ' / ' + await this.detail() + ' / ' + await this.eval(() => document.getElementById('ld-ver').textContent)); }
    await this.eval(() => { window.__macSaves = false; });
  }
  // What is in the browser's storage: { folder: [files] }
  stored() {
    return this.eval(async () => {
      const out = {};
      let root;
      try { root = await (await navigator.storage.getDirectory()).getDirectoryHandle('ja2-own'); } catch (e) { return out; }
      for await (const [name, h] of root.entries()) { out[name] = []; for await (const f of h.keys()) out[name].push(f); }
      return out;
    });
  }
  mounted() {
    return this.eval(() => ({ dir: FS.readdir('/game/gamedata/data'), maps: FS.stat('/game/gamedata/data/' + FS.readdir('/game/gamedata/data').find((n) => /^maps\.slf$/i.test(n))).size,
      own: !!ownZip.running, resversion: JSON.parse(new TextDecoder().decode(FS.readFile('/userdata/.ja2/ja2.json'))).resversion, line: document.getElementById('ld-ver').textContent }));
  }
  requests() {
    const urls = [];
    this.page.on('request', (r) => urls.push(new URL(r.url()).pathname));
    return urls;
  }
}

let g, packed;
before(async () => {
  packed = realZip();
  // The main menu only offers its load screen when there is a savegame.
  fs.mkdirSync(join(TMP, 'saves'));
  fs.copyFileSync(SAVE, join(TMP, 'saves', 'from-the-mac.sav'));
  await serve(false);
  g = await Site.open();
}, { timeout: 120000 });
after(async () => { if (g) await g.stop(); await unserve(); fs.rmSync(TMP, { recursive: true, force: true }); });

test('the public site answers as the game needs it, and has nothing private', { skip: !SITE, timeout: 60000 }, () => {
  assert.match(checkSite(ORIGIN), /everything as it should be/);
});

test('without a data package the page asks for a ZIP', { timeout: 60000 }, async () => {
  await g.go();
  await g.asks();
  assert.match(await g.title(), /Play with your own game/);
  assert.equal(new URL(g.page.url()).pathname, '/index.html', 'and stays there');
  assert.equal(await g.shows('package'), false, 'no package to offer');
  assert.equal(await g.shows('own'), false);
});

test('the start page: leads to the ZIP, and all its pictures are there', { timeout: 60000 }, async () => {
  const { play, how, zip } = await g.startPage();
  assert.equal(play, 'Choose your game');
  assert.match(how, /as a ZIP/);
  assert.equal(zip, false, 'one way to the ZIP is enough');
  const missing = await g.eval(async () => {
    const bad = [];
    for (const i of document.images) if (!(await fetch(i.src)).ok) bad.push(i.src);
    return bad.concat(document.images.length ? [] : 'no pictures');
  });
  assert.deepEqual(missing, []);
  // The headings and the button are in our own pixel letters, a font that page/letters.js makes.
  assert.deepEqual(await g.eval(async () => {
    await document.fonts.ready;
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''));
    return [...document.querySelectorAll('.px-gold, .px-caps, #play')].filter((e) => !getComputedStyle(e).fontFamily.split(',').some((f) => loaded.includes(f.trim().replace(/"/g, '')))).map((e) => e.textContent);
  }), []);
  assert.equal(await g.eval(() => document.querySelector('h1').textContent), 'Jagged Alliance 2');
  await g.eval(() => document.getElementById('play').click());
  await g.wait(() => location.pathname === '/index.html', 10000, 'the game page');
  await g.asks();
});

const wrong = {
  'not a ZIP': [() => { const p = join(TMP, 'notes.zip'); fs.writeFileSync(p, 'hello'); return p; }, /not a ZIP file/, /Choose a ZIP of your/],
  'an empty file': [() => { const p = join(TMP, 'empty.zip'); fs.writeFileSync(p, ''); return p; }, /not a ZIP file/, /Choose a ZIP of your/],
  'the installer': [() => { const p = join(TMP, 'setup.zip'); fs.writeFileSync(p, 'MZ' + 'x'.repeat(100)); return p; }, /not a ZIP file/, /install the game on a computer/],
  'a RAR archive': [() => { const p = join(TMP, 'rar.zip'); fs.writeFileSync(p, 'Rar!' + 'x'.repeat(100)); return p; }, /not a ZIP file/, /RAR archive/],
  'a ZIP copied only in part': [() => file('part.zip', fake('Data/'), { noEnd: true }), /damaged or not complete/, /Copy the ZIP to this device again/],
  'something else in the ZIP': [() => file('photos.zip', [{ name: 'photos/a.jpg', data: 'x' }]), /no Jagged Alliance 2/, /Maps\.slf/],
  'a ZIP of savegames': [() => file('saves.zip', [{ name: 'a.sav', data: 'x' }, { name: 'mercprofile.001', data: 'x' }]), /savegames, not the game/, /main menu/],
  'missing archives': [() => file('half.zip', fake('JA2/Data/').filter((e) => !/MAPS|SPEECH/.test(e.name))), /not complete/, /maps\.slf, npc_speech\.slf, radarmaps\.slf and 1 more\./],
  'Wildfire': [() => file('wf.zip', [...fake('Wildfire 6/Data/'), { name: 'Wildfire 6/WF6.exe', data: 'MZ' }]), /This is Wildfire/, /Only the original/],
  'Unfinished Business': [() => file('ub.zip', [...fake('JA2UB/Data/').filter((e) => !/MAPS/.test(e.name)), { name: 'JA2UB/JA2UB.exe', data: 'MZ' },
    { name: 'JA2UB/Data/Campaigns/Unfinished Business/MAPS.SLF', data: 'x' }]), /This is Unfinished Business/, /Only the original/],
  'other maps': [() => file('mod.zip', fake('Data/', { maps: 5000 })), /not the original game/, /maps are different/],
  'a password': [() => file('locked.zip', fake('Data/').map((e) => ({ ...e, flags: 1 }))), /has a password/, /without a password/],
  'an unknown compression': [() => file('lzma.zip', fake('Data/').map((e) => ({ ...e, method: 14 }))), /packed in a way/, /Compress/],
  'a damaged archive': [() => file('crc.zip', fake('Data/').map((e) => /SPEECH/.test(e.name) ? { ...e, crc: 1 } : e)), /damaged or not complete/, /"NPC_SPEECH\.SLF"/],
  'data that does not unpack': [() => file('bits.zip', fake('Data/').map((e) => /TILE/.test(e.name) ? { ...e, deflate: false, method: 8, data: Buffer.alloc(1000, 0xff) } : e)), /damaged or not complete/, /"TILESETS\.SLF"/],
};
for (const [name, [make, title, detail]] of Object.entries(wrong))
  test('wrong ZIP: ' + name, { timeout: 60000 }, async () => {
    const path = make();
    await g.pick(path);
    await g.says(title);
    assert.match(await g.detail(), detail);
    assert.ok(await g.shows('pick'), 'the next try is one tap away');
    assert.deepEqual(Object.values(await g.stored()).flat(), [], 'nothing is kept');
    assert.equal(await g.shows('cancel'), false);
    fs.rmSync(path);
  });

test('too little storage: said before unpacking, and when it runs out in the middle', { timeout: 60000 }, async () => {
  // Chrome tells pages a round number, so what it says is made up here, and what it does is a real quota.
  await g.eval(() => { navigator.storage.estimate = async () => ({ quota: 200e6, usage: 88e6 }); });
  await g.pick(GAME_ZIP);
  await g.says(/Not enough space on this device/);
  assert.match(await g.detail(), /needs 5\d\d MB, but only 107 MB are free/);
  assert.deepEqual(Object.values(await g.stored()).flat(), []);
  await g.eval(() => { delete navigator.storage.estimate; });
  const cdp = await g.page.createCDPSession(), quota = (n) => cdp.send('Storage.overrideQuotaForOrigin', { origin: ORIGIN, ...(n ? { quotaSize: n } : {}) });
  try {
    await g.pick(GAME_ZIP);
    await g.wait(() => /^\d\d+ \//.test(document.getElementById('substatus').textContent), 20000, 'progress');
    await quota(150e6);
    await g.says(/Not enough space on this device/);
    assert.match(await g.detail(), /filled up while unpacking/);
    assert.deepEqual(Object.values(await g.stored()).flat(), []);
  } finally { await quota(0); }
});

test('Cancel stops the import and removes what it had written', { timeout: 60000 }, async () => {
  await g.pick(GAME_ZIP);
  await g.wait(() => /^\d\d+ \//.test(document.getElementById('substatus').textContent), 20000, 'progress');
  assert.ok(await g.shows('cancel'));
  assert.equal(await g.shows('pick'), false);
  await g.eval(() => document.getElementById('ld-ver').click());   // the version line reloads the page, but not now
  await g.press('cancel');
  await g.says(/Import cancelled/, 6000);
  assert.deepEqual(Object.values(await g.stored()).flat(), []);
});

test('an import that breaks off (the page is closed) leaves nothing behind', { timeout: 60000 }, async () => {
  await g.pick(GAME_ZIP);
  await g.wait(() => /^\d\d+ \//.test(document.getElementById('substatus').textContent), 20000, 'progress');
  await g.go();
  await g.asks();
  await g.says(/The last import was not finished/);
  for (let i = 0; i < 20 && Object.keys(await g.stored()).length; i++) { await sleep(250); if (i === 8) { await g.go(); await g.asks(); } }
  assert.deepEqual(await g.stored(), {});
  await g.go();
  await g.asks();
  assert.match(await g.title(), /Play with your own game/, 'and is mentioned only once');
});

// Editions without a <language>.slf are told apart by the sizes in data-manifests.json. The
// last one is a ZIP64.
for (const [language, maps, extra] of [['ENGLISH', 78864275], ['FRENCH', 78863743], ['ITALIAN', 78864275, 'Italian.slf']])
  test('the language: ' + language, { timeout: 60000 }, async () => {
    const path = file('language.zip', [...fake('JA2/data/', { maps }), ...(extra ? [{ name: 'JA2/data/' + extra, data: 'x' }] : [])], { zip64: !!extra });
    await g.eval(() => { document.body.insertAdjacentHTML('beforeend', '<input type="file" id="test-zip">'); });
    await (await g.page.$('#test-zip')).uploadFile(path);
    const got = await g.eval(async () => {
      const input = document.getElementById('test-zip'), w = new Worker('import-worker.js');
      const r = await new Promise((res) => { w.onmessage = (e) => { if (!e.data.progress) res(e.data); }; w.postMessage({ file: input.files[0], free: Infinity }); });
      w.terminate(); input.remove();
      await (await navigator.storage.getDirectory()).removeEntry('ja2-own', { recursive: true });
      return r.done ? r.done.resversion : r;
    });
    assert.equal(got, language);
  });

test('the right ZIP: the game starts, in its language, with the big archives on demand', { timeout: 180000 }, async () => {
  const urls = g.requests();
  await g.pick(GAME_ZIP);
  await g.menu();
  const m = await g.mounted();
  assert.ok(m.own);
  assert.equal(m.resversion, 'GERMAN');
  assert.match(m.line, /Your own game: German, \d+ MB/);
  assert.equal(m.maps, packed.find((f) => /maps\.slf$/i.test(f.filename) && !/radar/i.test(f.filename)).end - packed.find((f) => /\/maps\.slf$/i.test(f.filename)).start);
  assert.ok(!m.dir.some((n) => /intro|ds_store|exe/i.test(n)), 'only what belongs to the game');
  // Every file as in the package: compared by checksum in the page.
  const sums = await g.eval(() => {
    const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), out = {};
    const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
    (function walk(d, rel) {
      for (const n of FS.readdir(d)) if (n !== '.' && n !== '..') {
        const st = FS.stat(d + '/' + n);
        if (FS.isDir(st.mode)) walk(d + '/' + n, rel + n + '/'); else out[rel + n] = st.size < 20e6 ? crc(FS.readFile(d + '/' + n)) : st.size;
      }
    })('/game/gamedata/data', '');
    return out;
  });
  const fd = fs.openSync(join(PLAY, 'ja2-gamedata.data'), 'r'), want = {};
  for (const f of packed) {
    const n = f.end - f.start, b = Buffer.alloc(n < 20e6 ? n : 0);
    fs.readSync(fd, b, 0, b.length, f.start);
    want[f.filename.replace('/game/gamedata/data/', '').toLowerCase()] = n < 20e6 ? zlib.crc32(b) : n;
  }
  fs.closeSync(fd);
  assert.deepEqual(sums, want);
  const [folder, ...more] = Object.entries(await g.stored());
  assert.deepEqual(more, []);
  assert.deepEqual(folder[1].sort(), ['anims.slf', 'battlesnds.slf', 'loadscreens.slf', 'manifest.json', 'maps.slf', 'music.slf', 'npc_speech.slf', 'small.bin', 'sounds.slf', 'speech.slf', 'tilesets.slf']);
  assert.ok(!urls.some((u) => /ja2-gamedata\.data/.test(u)), 'nothing asked for the package');
  // The savegames: server.py keeps a copy, the public site is asked for nothing and does not talk about it.
  assert.equal(urls.some((u) => /ja2-saves/.test(u)), !SITE);
  if (SITE) assert.doesNotMatch(await g.eval(() => document.getElementById('ld-ver').textContent), /\bMac\b/);
});

test('the next start needs no ZIP, also without network, and savegames load', { timeout: 240000 }, async () => {
  const start = await g.startPage();
  assert.equal(start.play, 'Play');
  assert.match(start.how, /your own game, which is on this device/);
  // Nothing has changed on the server, so sw.js keeps its set of the page's files. It would have a new id.
  const sets = () => g.eval(async () => (await (await caches.match('page-sets')).json()).sets.map((s) => s.id)), had = await sets();
  await g.go();
  await g.menu();
  assert.deepEqual(await sets(), had, 'the page\'s files were not loaded again');
  assert.ok((await g.mounted()).own);
  if (SITE) await g.eval((b64) => {                                // no server.py that brings the first savegame
    FS.writeFile('/userdata/.ja2/SavedGames/first.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    window.__ja2Sync();
  }, fs.readFileSync(SAVE).toString('base64')).then(() => sleep(1500));
  await unserve();
  await g.go();
  await g.menu();
  assert.ok((await g.mounted()).own);
  assert.match(await g.eval(() => document.getElementById('ld-ver').textContent), /Archives read from this device/);
  await sleep(1500);
  await g.load(SAVE);
  assert.equal(await g.screen(), SCREEN.GAME);
  assert.equal((await g.state()).sector, 'C13');
  assert.ok(await g.eval(() => window.__ja2LazyStats.bytes) > 1e6, 'the sector came from the archives on the device');
  await g.shot('own-zip-offline-c13');
});

test('a second window: the game is open already, and leaves the first one\'s savegames alone', { timeout: 60000 }, async () => {
  const first = g.page, path = '/userdata/.ja2/SavedGames/two-windows.sav';
  const save = (text) => g.eval((p, t) => { FS.writeFile(p, t); return new Promise((ok) => syncSaves(ok)); }, path, text);
  const stored = () => g.eval((p) => new Promise((ok) => {
    const r = indexedDB.open('/userdata');
    r.onsuccess = () => { const q = r.result.transaction('FILE_DATA').objectStore('FILE_DATA').get(p); q.onsuccess = () => { r.result.close(); ok(q.result && new TextDecoder().decode(q.result.contents)); }; };
  }), path);
  await save('old');
  const second = await g.browser.newPage();
  try {
    g.page = second;
    await g.go();
    await g.says(/open in another window/, 30000);
    await sleep(2000);                                             // it has read the storage by now
    g.page = first;
    await save('new');
    g.page = second;
    await g.eval(() => window.__ja2Sync());                        // what it does every 15 s, and when it is hidden
    await sleep(1000);
    assert.equal(await stored(), 'new');
  } finally { await second.close(); g.page = first; }
});

test('a second import that fails keeps the first; one that works replaces it', { timeout: 120000 }, async () => {
  await serve(false);
  const old = Object.keys(await g.stored());
  await g.eval(() => ownZip.askNext());
  await g.go();
  await g.asks();
  assert.match(await g.title(), /Your own game is on this device/);
  assert.ok(await g.shows('own') && await g.shows('remove'));
  const bad = file('bad.zip', fake('Data/').map((e) => /TILESETS/.test(e.name) ? { ...e, crc: 1 } : e));
  await g.pick(bad);
  await g.says(/damaged/);
  assert.deepEqual(Object.keys(await g.stored()), old);
  const other = file('other.zip', fake(''));                       // without a folder, what is in Data directly
  await g.eval(() => { HTMLScriptElement.prototype.setAttribute = () => {}; document.body.appendChild = () => {}; });  // no engine for a game of zeros
  await g.pick(other);
  await g.says(/Starting the game/);
  const now = Object.keys(await g.stored());
  assert.equal(now.length, 1);
  assert.notDeepEqual(now, old);
  // Damaged in storage: a message and a way on, no game that hangs.
  await g.eval(async (n) => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('ja2-own')).getDirectoryHandle(n); await d.removeEntry('small.bin'); }, now[0]);
  await g.go();
  await g.says(/The imported game could not be read/);
  await g.eval(() => document.getElementById('ld-play').click());   // Try again
  await sleep(1000);
  await g.says(/The imported game could not be read/);
  await g.eval(() => document.getElementById('ld-older').click());  // Choose the ZIP again
  await sleep(1000);
  await g.asks();
  assert.match(await g.title(), /Your own game could not be read/);
  assert.equal(await g.shows('own'), false);
  await g.press('remove'); await g.press('remove');
  await g.says(/The imported game is removed/);
  assert.deepEqual(await g.stored(), {});
});

test('with a data package: that starts as before, and the options screen changes to the ZIP and back', { skip: SITE, timeout: 300000 }, async () => {
  await unserve();
  await serve(true);
  const start = await g.startPage();
  assert.equal(start.play, 'Play');
  assert.match(start.how, /This server has the game.*about \d+ MB/);
  assert.ok(start.zip);
  await g.eval(() => document.getElementById('own').click());      // Use your own copy instead: asks at once
  await g.wait(() => location.pathname === '/index.html', 10000, 'the game page');
  await g.asks();
  await g.eval(() => localStorage.removeItem('ja2_data_ask'));
  await g.go();
  await g.menu();
  assert.equal((await g.mounted()).own, false);
  assert.deepEqual(await g.stored(), {});
  await sleep(1500);
  await g.load(SAVE);
  await g.eval(() => window.__ja2Sync());
  await sleep(1000);

  await g.eval(() => ownZip.dialog());
  const rows = () => g.eval(() => [...document.querySelectorAll('#ja2-data [data-use]')].filter((b) => !b.hidden).map((b) => b.dataset.use + (b.classList.contains('on') ? '*' : '')).join(' '));
  assert.equal(await rows(), 'package* own');
  await g.eval(() => document.querySelector('#ja2-data [data-use="own"]').click());
  assert.equal(await rows(), 'package own*');
  await g.eval(() => document.querySelector('#ja2-data [data-act="close"]').click());

  await g.go();                                                    // asks: there is no import yet
  await g.asks();
  await g.wait(() => document.querySelector('#ld-zip [data-act="package"]').getClientRects().length, 10000, 'the way back to the package');
  await g.pick(GAME_ZIP);
  await g.menu();
  assert.ok((await g.mounted()).own);
  assert.ok(await g.eval(() => FS.readdir('/userdata/.ja2/SavedGames').includes('scenario.sav')), 'the savegames are the same');

  await g.eval(() => ownZip.dialog());
  await g.wait(() => !document.querySelector('#ja2-data [data-use="package"]').hidden, 10000, 'the package to be offered');
  await g.wait(() => !document.querySelector('#ja2-data [data-use="ask"]').hidden, 10000, 'the import to be found');
  assert.equal(await rows(), 'package own* ask');
  await g.eval(() => document.querySelector('#ja2-data [data-use="package"]').click());
  await g.go();
  await g.menu();
  assert.equal((await g.mounted()).own, false);
  assert.equal(Object.keys(await g.stored()).length, 1, 'the import stays for later');
  assert.deepEqual(g.errors, []);
});
