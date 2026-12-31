// SPDX-License-Identifier: GPL-3.0-or-later
// The savegames in the browser's storage (play/page/engine.js), in the headless Chrome against a server.py of its
// own, as on the public site without the backup on the server: a flush makes the storage equal to the memory, so
// none may run before the storage has been read. Run: node --test tests/test_saves.mjs. Half a minute. Needs the data
// package in play/. decisions/2026-12-31-no-flush-before-the-savegames-are-read.md. A second window: test_zip.mjs.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { REPO } from './browser.mjs';
import { Ja2, sleep } from './drive.mjs';
import { freePort } from './apache.mjs';

const PLAY = join(REPO, 'play'), PORT = await freePort(), ORIGIN = 'http://localhost:' + PORT;
const TMP = fs.mkdtempSync(join(process.env.TMPDIR || '/tmp', 'ja2-saves-')), DIR = join(TMP, 'site');
const FOLDER = '/userdata/.ja2/SavedGames/';

let g, server;
before(async () => {
  fs.mkdirSync(DIR);
  for (const f of fs.readdirSync(PLAY)) if (!/^(index\.html|ja2-saves-backup|tls-.*|\.env|__pycache__)$/.test(f)) fs.symlinkSync(join(PLAY, f), join(DIR, f));
  const html = fs.readFileSync(join(PLAY, 'index.html'), 'utf8');
  fs.writeFileSync(join(DIR, 'index.html'), html.replace(/<meta name="ja2-saves-backup".*>\n/, ''));
  server = spawn('python3', [join(DIR, 'server.py')], { stdio: 'ignore', env: { ...process.env, PORT: String(PORT), OPENMW_LAUNCHER: '0', SAVE_DIR: join(TMP, 'saves') } });
  for (let i = 0; i < 50; i++) { if (await fetch(ORIGIN + '/sw.js').then((r) => r.ok, () => false)) break; await sleep(100); }
  g = await Ja2.start({ origin: ORIGIN });
  assert.equal(await g.eval(() => __macBackup), false, 'no backup on the server');
  // The storage fails as often as `test_fail` says when its content is read, which only IDBFS does this way, and
  // opens `test_slow` ms late the first time.
  await g.page.evaluateOnNewDocument(() => {
    const cursor = IDBIndex.prototype.openKeyCursor, open = IDBFactory.prototype.open;
    let fail = +localStorage.getItem('test_fail') || 0, slow = +localStorage.getItem('test_slow') || 0;
    localStorage.removeItem('test_fail'); localStorage.removeItem('test_slow');
    // __pass(s): what the page does every so many seconds, for s seconds, at once.
    const every = new Map(), set = window.setInterval, clear = window.clearInterval;
    window.setInterval = (fn, ms, ...a) => { const id = set(fn, ms, ...a); every.set(id, [fn, ms]); return id; };
    window.clearInterval = (id) => { every.delete(id); clear(id); };
    window.__pass = (s) => { for (let t = 1; t <= s; t++) for (const [fn, ms] of [...every.values()]) if (ms >= 1000 && t * 1000 % ms === 0) fn(); };
    IDBIndex.prototype.openKeyCursor = function (...a) {
      if (fail-- > 0) throw new DOMException('Connection to Indexed Database server lost', 'UnknownError');
      return cursor.apply(this, a);
    };
    IDBFactory.prototype.open = function (...a) {
      if (!slow || a[0] !== '/userdata') return open.apply(this, a);
      const late = {}, ms = slow;
      slow = 0;
      window.__reading = true;
      setTimeout(() => {
        const r = open.apply(this, a);
        r.onupgradeneeded = (e) => late.onupgradeneeded(e);
        r.onsuccess = () => { window.__reading = false; late.result = r.result; late.onsuccess(); };
        r.onerror = (e) => late.onerror(e);
      }, ms);
      return late;
    };
  });
}, { timeout: 120000 });
after(async () => { if (g) await g.stop(); if (server) server.kill(); fs.rmSync(TMP, { recursive: true, force: true }); });

const go = (set = {}) => g.eval((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, set)
  .then(() => g.page.goto(ORIGIN + '/index.html?autoplay', { waitUntil: 'domcontentloaded' }));
const menu = () => g.wait(() => window.__ja2Booted && window.__ja2Screen === 15, 60000, 'the main menu');
const asked = () => g.wait(() => /could not be read/.test(document.getElementById('ld-status').textContent) && !document.getElementById('ld-older').hidden, 60000, 'the question');
const press = (id) => g.eval((id) => document.getElementById(id).click(), id);
const here = () => g.eval((d) => { try { return FS.readdir(d).filter((n) => /\.sav$/.test(n)).sort(); } catch (e) { return []; } }, FOLDER);
const write = (name, text) => g.eval((p, t) => { FS.mkdirTree(p.slice(0, p.lastIndexOf('/'))); FS.writeFile(p, t); }, FOLDER + name, text);
// Everything that makes the page write its savegames, and time to do it.
const flush = async () => { await g.eval(() => { window.__ja2Sync(); window.dispatchEvent(new Event('pagehide')); syncSaves(() => {}); }); await sleep(1000); };
// The savegames in IndexedDB, read past IDBFS: { name: text }
const stored = () => g.eval((d) => new Promise((ok, no) => {
  const r = indexedDB.open('/userdata');
  r.onerror = () => no(r.error);
  r.onsuccess = () => {
    const out = {}, tx = r.result.transaction('FILE_DATA', 'readonly'), c = tx.objectStore('FILE_DATA').openCursor();
    c.onsuccess = () => {
      const at = c.result;
      if (!at) return;
      if (at.key.startsWith(d) && at.value.contents) out[at.key.slice(d.length)] = new TextDecoder().decode(at.value.contents);
      at.continue();
    };
    tx.oncomplete = () => { r.result.close(); ok(out); };
  };
}), FOLDER);
const SAVES = { 'Drassen.sav': 'the airport', 'QuickSave.sav': 'the bar' };

test('a save reaches the storage, and the next start has it', { timeout: 60000 }, async () => {
  for (const n in SAVES) await write(n, SAVES[n]);
  await flush();
  assert.deepEqual(await stored(), SAVES);
  await go();
  await menu();
  assert.deepEqual(await here(), Object.keys(SAVES));
});

test('the page is left while the savegames are still being read: they stay', { timeout: 60000 }, async () => {
  await go({ test_slow: 3000 });
  await g.wait(() => window.__reading, 30000, 'the start to read the storage');
  await flush();
  assert.equal(await g.eval(() => window.__reading), true, 'still reading');
  assert.deepEqual(await stored(), SAVES);
  await menu();
  assert.deepEqual(await here(), Object.keys(SAVES), 'and the game has them');
});

test('the storage fails once: read again, without a word', { timeout: 60000 }, async () => {
  await go({ test_fail: 1 });
  await menu();
  assert.deepEqual(await here(), Object.keys(SAVES));
  assert.equal(await g.eval(() => document.getElementById('ld-older').hidden), true, 'no question');
  await flush();
  assert.deepEqual(await stored(), SAVES);
});

test('the storage cannot be read: the page asks, waits for the answer, and deletes nothing', { timeout: 90000 }, async () => {
  await go({ test_fail: 2 });
  await asked();
  await flush();
  assert.deepEqual(await stored(), SAVES);
  await g.eval(() => { window.__same = true; window.__pass(100); });   // the start-up watch (page/boot.js) reloads a start that hangs for 30 s
  await sleep(1000);
  assert.equal(await g.eval(() => window.__same), true, 'the page was not loaded again');
  await asked();
  assert.match(await g.eval(() => document.getElementById('substatus').textContent), /still there.*Indexed Database server lost/);
  await g.shot('savegames-could-not-be-read');
  await press('ld-play');                  // Try again
  await sleep(1000);
  await menu();
  assert.deepEqual(await here(), Object.keys(SAVES));
});

test('played without them: nothing is written, the page says so, and the next start has them again', { timeout: 90000 }, async () => {
  await go({ test_fail: 2 });
  await asked();
  await press('ld-older');
  await menu();
  assert.deepEqual(await here(), []);
  await write('new.sav', 'x');
  await flush();
  assert.deepEqual(await stored(), SAVES);
  const bar = () => g.eval(() => { const d = [...document.body.children].find((e) => /not be read at the start/.test(e.textContent) && e.id !== 'status'); return d ? d.textContent : null; });
  assert.match(await bar(), /Export/);
  await g.shot('savegames-not-kept-bar');
  await g.eval(() => [...document.body.children].find((e) => /not be read at the start/.test(e.textContent) && e.id !== 'status').click());
  await flush();
  assert.equal(await bar(), null, 'said once');
  await go();
  await menu();
  assert.deepEqual(await here(), Object.keys(SAVES));
  await write('Drassen.sav', 'the mine');
  await flush();
  assert.equal((await stored())['Drassen.sav'], 'the mine', 'and saves are kept as ever');
});

test('settings.html opened first in a new browser: the game can use the database it makes', { timeout: 60000 }, async () => {
  await g.page.goto(ORIGIN + '/privacy.html', { waitUntil: 'load' });
  await g.eval(() => new Promise((ok, no) => { const r = indexedDB.deleteDatabase('/userdata'); r.onsuccess = ok; r.onerror = r.onblocked = no; }));
  await g.page.goto(ORIGIN + '/settings.html', { waitUntil: 'load' });
  await sleep(500);
  await go();
  await menu();
  await write('first.sav', 'x');
  await flush();
  assert.deepEqual(await stored(), { 'first.sav': 'x' });
});
