// SPDX-License-Identifier: GPL-3.0-or-later
// A new release on the server (play/sw.js, play/page/whats-new.js), in the headless Chrome against a server.py of
// its own: the question on the loading screen, no, a late yes on the options screen, and yes. Run:
// node --test tests/test_update.mjs. Under half a minute. Needs the data package in play/.
// decisions/2026-12-30-whats-new-and-ask-before-an-update.md. The worker's part alone: test_sw.mjs.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { REPO } from './browser.mjs';
import { Ja2, sleep } from './drive.mjs';
import { freePort } from './apache.mjs';

const PLAY = join(REPO, 'play'), PORT = await freePort(), ORIGIN = 'http://localhost:' + PORT;
const TMP = fs.mkdtempSync(join(process.env.TMPDIR || '/tmp', 'ja2-update-')), DIR = join(TMP, 'site');
const text = (n) => 'Something that is new in version ' + n + '.';
// The server has the releases 1 to n.
function release(n) {
  const list = Array.from({ length: n }, (_, i) => ({ version: n - i, date: '2026-12-' + (10 + n - i), new: [text(n - i)], fixed: ['A <b>fault</b>.'] }));
  fs.writeFileSync(join(DIR, 'releases.json'), JSON.stringify(list));
}

let g, server;
before(async () => {
  fs.mkdirSync(DIR);
  for (const f of fs.readdirSync(PLAY)) if (!/^(releases\.json|ja2-saves-backup|tls-.*|\.env|__pycache__)$/.test(f)) fs.symlinkSync(join(PLAY, f), join(DIR, f));
  release(1);
  server = spawn('python3', [join(DIR, 'server.py')], { stdio: 'ignore', env: { ...process.env, PORT: String(PORT), OPENMW_LAUNCHER: '0', SAVE_DIR: join(TMP, 'saves') } });
  for (let i = 0; i < 50; i++) { if (await fetch(ORIGIN + '/sw.js').then((r) => r.ok, () => false)) break; await sleep(100); }
  g = await Ja2.start({ origin: ORIGIN });
}, { timeout: 120000 });
after(async () => { if (g) await g.stop(); if (server) server.kill(); fs.rmSync(TMP, { recursive: true, force: true }); });

const go = () => g.page.goto(ORIGIN + '/index.html', { waitUntil: 'domcontentloaded' });
const asked = () => g.wait(() => document.getElementById('ld-new'), 15000, 'the question');
const press = (act) => g.eval((a) => document.querySelector('#ld-new [data-act="' + a + '"]').click(), act);
const line = (n) => g.wait((n) => document.getElementById('ld-ver').textContent.includes('Version ' + n + ' '), 15000, 'version ' + n + ' in the version line', n);
const play = async () => {
  await g.wait(() => !document.getElementById('ld-play').hidden, 60000, 'the Play button');
  assert.equal(await g.eval(() => document.getElementById('ld-new')), null, 'no question');
  await g.eval(() => document.getElementById('ld-play').click());
  await g.wait(() => window.__ja2Booted && window.__ja2Screen === 15, 60000, 'the main menu');
};

test('a new release: the loading screen says what is new, and loads nothing big before the answer', { timeout: 60000 }, async () => {
  release(3);
  await go();
  await asked();
  const said = await g.eval(() => ({ title: document.getElementById('ld-status').textContent, heads: [...document.querySelectorAll('#ld-new h3')].map((h) => h.textContent),
    lines: [...document.querySelectorAll('#ld-new li')].map((l) => l.textContent), engine: !!document.querySelector('script[src^="e/"]') }));
  assert.match(said.title, /new version/);
  assert.deepEqual(said.heads, ['Version 313 December 2026', 'Version 212 December 2026']);
  assert.deepEqual(said.lines, [text(3), 'A <b>fault</b>.', text(2), 'A <b>fault</b>.']);
  assert.equal(said.engine, false);
  await g.wait(() => /You have version 1\./.test(document.getElementById('substatus').textContent), 5000, 'the version that is here');
});

test('Not now: the version of before plays, and is not asked again', { timeout: 120000 }, async () => {
  await press('later');
  await line(1);
  await play();
  await go();
  await line(1);
  await play();
});

test('the options screen lists the releases and takes a late yes, for the next start', { timeout: 120000 }, async () => {
  assert.equal(await g.eval(() => whatsNew.waiting()), true);
  await g.eval(() => whatsNew.dialog());
  await g.wait(() => document.querySelectorAll('#ja2-new h3').length === 3, 5000, 'three releases');
  assert.deepEqual(await g.eval(() => [...document.querySelectorAll('#ja2-new h3 small')].map((s) => s.textContent.split(' \u00b7 ')[1])), ['not installed yet', 'not installed yet', 'you have this one']);
  await g.eval(() => document.querySelector('#ja2-new [data-act="update"]').click());
  await g.wait(() => !document.querySelector('#ja2-new p').hidden, 6000, 'the answer');
  assert.match(await g.eval(() => document.querySelector('#ja2-new p').textContent), /The next start brings version 3/);
  assert.equal(await g.eval(() => whatsNew.waiting()), false);
  await go();
  await line(3);
  await play();
  await g.eval(() => whatsNew.dialog());
  await g.wait(() => document.querySelectorAll('#ja2-new h3').length === 3, 5000, 'three releases');
  assert.equal(await g.eval(() => document.querySelector('#ja2-new [data-act="update"]').getClientRects().length), 0, 'nothing to update');
});

// What the browser keeps: the engines' folders, and how many entries of the game data.
const kept = () => g.eval(async () => {
  const urls = (await (await caches.open('ja2-data-v2')).keys()).map((r) => new URL(r.url).pathname);
  return { engines: [...new Set(urls.filter((u) => u.startsWith('/e/')).map((u) => u.split('/')[2]))].sort(), data: urls.filter((u) => u.startsWith('/ja2-gamedata')).length };
});

test('Update: the page loads again and starts the new version; engines of versions long gone leave the device', { timeout: 120000 }, async () => {
  const had = await kept();
  assert.equal(had.engines.length, 1);
  assert.ok(had.data > 2);
  await g.eval(async () => { const c = await caches.open('ja2-data-v2'); for (const f of ['ja2.js', 'ja2.wasm', 'ja2.data']) await c.put('e/0123456789ab/' + f, new Response('old')); });
  assert.equal((await kept()).engines.length, 2);
  release(4);
  await go();
  await asked();
  await press('update');
  await line(4);
  await play();
  assert.deepEqual(await kept(), had, 'only the old one is gone');
  assert.deepEqual(g.errors, []);
});

test('a restart that loads the quick save asks nothing', { timeout: 60000 }, async () => {
  release(5);
  await g.eval(() => sessionStorage.setItem('ja2_resume', 'quick'));
  await go();
  await g.wait(() => window.__ja2Booted && window.__ja2Screen === 15, 60000, 'the main menu, without a tap');
  await line(4);
  await go();
  await asked();
});
