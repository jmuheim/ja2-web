// SPDX-License-Identifier: GPL-3.0-or-later
// The engine in the page: boot, screens, input, savegames, frames. These are the seams an engine
// change can break: the calls out of the wasm (__ja2SetScreen, __ja2Sync, onGameReady), the pump
// (_ja2_pump_frame), the file system (IDBFS saves, the data package, lazy archives), the frame upload
// the side panel paints from, and mouse, touch and keys through SDL.
'use strict';

// The savegame the tests load (listed in tests/saves.txt, served by tests/serve.sh's backup): day 1,
// Drassen airport (B13), five mercs, the player's turn in a battle - nothing moves until the player
// acts, which keeps the frames comparable. It was saved on the strategic map, so it loads there.
const SAVE = { file: '2026-12-13t21-31-37z-start.sav', sector: 'B13', screen: SCREEN.MAP };
const MENU = { NEW: 0, LOAD: 1, PREFERENCES: 2, CREDITS: 3, QUIT: 4 };
const SAVES = '/userdata/.ja2/SavedGames';

// Main menu button i (MainMenuScreen.cc: centred, MAINMENU_Y 277, 37 apart).
function menuButton(g, i) { return [g.canvas.width >> 1, g.std(0, 277 + i * 37 + 12)[1]]; }
// The page's own flush (__ja2Sync: IDBFS and the Mac mirror), and wait until IDBFS is done. Never
// FS.syncfs beside it: two at once race on files removed in between.
async function flush(g) {
  const FS = g.FS, orig = FS.syncfs;
  let done;
  const p = new Promise((r) => { done = r; });
  FS.syncfs = function (populate, cb) { FS.syncfs = orig; return orig.call(FS, populate, function (e) { done(e); if (cb) cb(e); }); };
  g.win.__ja2Sync();
  const err = await Promise.race([p, sleep(10000).then(() => 'timeout')]);
  FS.syncfs = orig;
  return err;
}
function removeTestFiles(g) {
  g.saves().filter((n) => /^test-/.test(n)).forEach((n) => { try { g.FS.unlink(SAVES + '/' + n); } catch (e) {} });
}
// The full screen switch on the options screen, with a browser that only says what it was asked (a frame may not
// fill the screen). decisions/2026-12-29-full-screen-on-the-ipad.md
async function fullScreenSwitch(t, g) {
  const d = g.doc, root = d.documentElement, b = d.querySelector('#ja2-scale [data-act=full]');
  let full = null, asked = 0, enabled = false;
  const change = () => d.dispatchEvent(new g.win.Event('fullscreenchange'));
  const key = () => g.win.localStorage.getItem('ja2_fullscreen');
  const tap = () => g.win.dispatchEvent(new g.win.Event('touchend'));
  const nav = g.win.navigator, media = g.win.matchMedia;
  for (const n of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(d, n, { configurable: true, get: () => enabled });
  for (const n of ['fullscreenElement', 'webkitFullscreenElement']) Object.defineProperty(d, n, { configurable: true, get: () => full });
  root.requestFullscreen = () => { asked++; full = root; change(); return Promise.resolve(); };
  d.exitFullscreen = () => { full = null; change(); return Promise.resolve(); };
  try {
    change(); tap();
    t.ok(!shown(b), 'full screen is not offered where the browser has none');
    enabled = true; change(); tap();
    t.ok(shown(b) && !b.classList.contains('on') && !asked, 'offered with one, off at first, and a tap asks for nothing');
    b.click();
    t.eq([asked, key(), b.classList.contains('on')], [1, '1', true], 'on: asked for, remembered, marked');
    full = null; change(); await sleep(800); tap();
    t.eq([asked, b.classList.contains('on')], [1, false], 'left by the player: a tap does not bring it back');
    b.click();
    t.eq(asked, 2, 'the button does');
    b.click();
    t.eq([full, key()], [null, null], 'off: left and forgotten');
    // Android from the home screen fills the screen already. iOS says the same, but its bar is there (WebKit bug 264218).
    g.win.matchMedia = (q) => (/display-mode: fullscreen/.test(q) ? { matches: true } : media.call(g.win, q));
    change();
    t.ok(!shown(b), 'not offered in an app that fills the screen');
    Object.defineProperty(nav, 'standalone', { configurable: true, value: true });
    change();
    t.ok(shown(b), 'offered in the home screen app of iOS, which only says that it does');
    // With WebKit's old names only.
    Object.defineProperty(d, 'fullscreenEnabled', { configurable: true, value: undefined });
    Object.defineProperty(d, 'fullscreenElement', { configurable: true, value: undefined });
    root.requestFullscreen = d.exitFullscreen = undefined;
    root.webkitRequestFullscreen = () => { asked++; full = root; d.dispatchEvent(new g.win.Event('webkitfullscreenchange')); };
    d.webkitExitFullscreen = () => { full = null; d.dispatchEvent(new g.win.Event('webkitfullscreenchange')); };
    b.click();
    t.eq([asked, !!full, b.classList.contains('on')], [3, true, true], 'on with the old names');
    b.click();
    t.eq([full, key()], [null, null], 'and off');
  } finally {
    g.win.localStorage.removeItem('ja2_fullscreen');
    for (const n of ['fullscreenEnabled', 'webkitFullscreenEnabled', 'fullscreenElement', 'webkitFullscreenElement', 'exitFullscreen', 'webkitExitFullscreen']) delete d[n];
    delete root.requestFullscreen; delete root.webkitRequestFullscreen; delete nav.standalone; g.win.matchMedia = media;
    change();
  }
}
// As if the player had chosen these files with Import on the main menu.
function importSaves(g, files) {
  const input = g.doc.querySelector('#ja2-saves input[type=file]'), dt = new g.win.DataTransfer();
  files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  input.dispatchEvent(new g.win.Event('change'));
}
// Shown on the page (offsetParent is null for position:fixed, so not that).
function shown(el) { return !!el && !el.hidden && el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden'; }
// The game state the engine reports (WebState.cc).
function gameState(t, g) {
  const st = g.win.__ja2GameState;
  if (!st) t.fail('no game state reported (window.__ja2GameState)');
  return st;
}
// Every control of ours on the page, the panel and, on the strategic map, the game's picture: which of them
// overlap, or lie outside the window. Portraits belong inside their chips.
function overlaps(g) {
  const w = g.win, d = g.doc, out = [], list = [], canvas = d.getElementById('canvas');
  const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const add = (name, r, el) => list.push({ name, r, el });
  d.querySelectorAll('#ja2-bar button,#ja2-right button,#ja2-zoom,#ja2-panel-x,#ja2-guide-btn,#ja2-guide-btn .badges i,#ja2-marks-off,#ja2-kbd,#ja2-msgs,#ja2-avatars,#ja2-muted,#ja2-field,#ja2-field .top,#ja2-exits-btn,#ja2-aim-btn,#ja2-exits button')
    .forEach((e) => { if (shown(e) && !e.closest('[hidden]')) add(e.id || e.textContent.trim() || e.tagName, rect(e), e); });
  const side = d.getElementById('ja2-side');
  if (shown(side)) {
    const r = rect(side);
    if (w.__ja2SidePanel.active()) r.t = r.b - 3 * w.__ja2SidePanel.panelHeight() * (r.b - r.t) / side.height;   // the pieces at the column's bottom
    add('the panel', r, side);
  }
  if (g.screen() === SCREEN.MAP) {
    const r = rect(canvas), k = (r.r - r.l) / canvas.width, x = (r.l + r.r) / 2, y = (r.t + r.b) / 2;
    add('the map', { l: x - 320 * k, r: x + 320 * k, t: y - 240 * k, b: y + 240 * k }, canvas);
  }
  list.forEach((a, i) => {
    if (a.r.l < -0.5 || a.r.t < -0.5 || a.r.r > w.innerWidth + 0.5 || a.r.b > w.innerHeight + 0.5) out.push(a.name + ' leaves the window');
    list.slice(i + 1).forEach((b) => {
      if (a.el.contains(b.el) || b.el.contains(a.el)) return;
      // The tips' box is wider than what is in it, and an exit's button may stand beside that.
      if ((a.el.id === 'ja2-field' || b.el.id === 'ja2-field') && (a.el.dataset.exit || b.el.dataset.exit)) return;
      if (Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l) > 0.5 && Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t) > 0.5) out.push(a.name + ' × ' + b.name);
    });
  });
  d.querySelectorAll('#ja2-avatars button canvas').forEach((c) => {
    const p = rect(c.parentNode), q = rect(c);             // 48 px wide in a chip of 52 px
    if (q.l < p.l - 2.1 || q.r > p.r + 2.1 || q.t < p.t - 1 || q.b > p.b + 1) out.push('the portrait of ' + c.parentNode.title + ' is outside its chip');
  });
  return { n: list.length, out };
}
function checkOverlaps(t, g, where) {
  const o = overlaps(g);
  t.ok(o.n > 3, where + ': the controls are there (' + o.n + ')');
  t.eq(o.out, [], where + ': nothing overlaps');
}
function seriousErrors(g) { return g.errors.filter((e) => /pump|abort|RuntimeError|unreachable|null function|out of memory|stopped/i.test(e)); }

// Only the test save on the load screen, so it is the first slot. The others in this origin are
// copies the test server's backup once had; the backup is not touched.
function onlyTestSave(g, save) {
  g.saves().filter((n) => /\.sav$/i.test(n) && n !== save.file).forEach((n) => g.FS.unlink(SAVES + '/' + n));
}
async function loadTestSave(t, g, how, save) {
  save = save || SAVE;
  const act = how === 'tap' ? (x, y) => g.tap(x, y) : (x, y) => g.click(x, y);
  t.ok(g.saves().indexOf(save.file) >= 0, save.file + ' is in ' + SAVES + ' (pulled from the test backup at boot)');
  onlyTestSave(g, save);
  await act(...menuButton(g, MENU.LOAD));
  await g.waitScreen(SCREEN.SAVE_LOAD);
  // SaveLoadScreen.cc: first slot at (17, 49), 575×30; Load button at (123, 438).
  await act(...g.std(17 + 200, 49 + 15));
  await sleep(300);
  await act(...g.std(123 + 40, 438 + 12));
  await g.waitScreen(save.screen, 90000);
  await sleep(1000);
}
// From the strategic map to the tactical screen: Escape, when nothing else is open (MapScreen.cc
// HandleKeyESC).
async function toTactical(g) {
  await g.press('Escape', 'Escape', 27);
  await g.waitScreen(SCREEN.GAME, 30000);
  await sleep(1000);
}

session('desktop 1024x768', { w: 1024, h: 768, query: 'side=0&overlay=0' }, (test) => {
  test('boots to the main menu', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    removeTestFiles(g);   // left by an earlier run that broke off
    t.ok(typeof g.win.Module._ja2_pump_frame === 'function', '_ja2_pump_frame is exported');
    t.ok(g.screens.length > 0, '__ja2SetScreen was called by the engine');
    t.note('screens: ' + g.screens.join(' → '));
    t.eq(g.canvas.width + 'x' + g.canvas.height, '1024x768', 'framebuffer follows the frame size (?side=0)');
    const f0 = g.frameCount; await sleep(1000);
    t.ok(g.frameCount > f0, 'the engine keeps uploading frames (pump runs)');
    t.note((g.frameCount - f0) + ' frame uploads in 1 s');
    t.eq(seriousErrors(g), [], 'no serious errors');
  });

  test('version line, audio, service worker', async (t) => {
    const g = t.game, w = g.win;
    const ver = g.doc.getElementById('ld-ver').textContent;
    t.ok(ver.indexOf('Engine ' + ENGINE_ID.slice(0, 8)) >= 0, 'the version line names the engine (' + ver.slice(0, 120) + ')');
    t.ok(w.__ja2AudioCtx && w.__ja2AudioCtx instanceof w.AudioContext, 'the engine made its AudioContext (AudioWorklet backend)');
    t.ok(w.__ja2AudioCtx && w.__ja2AudioCtx.audioWorklet, 'with an audio worklet');
    const reg = await w.navigator.serviceWorker.getRegistration();
    t.ok(reg && reg.active, 'sw.js is registered and active');
    const keys = await w.caches.keys();
    t.ok(keys.indexOf('ja2-shell-v2') >= 0, 'the shell cache exists (' + keys.join(', ') + ')');
    // The page's files are one set in one entry (tests/test_sw.mjs tests its logic). This page's set must
    // have whatever index.html loads.
    const res = await (await w.caches.open('ja2-shell-v2')).match('page-sets'), all = res && await res.json();
    const set = all && all.sets.find((x) => x.id === all.current);
    t.ok(set, 'a complete set of the page\'s files is kept for offline play');
    if (set) {
      const page = Array.from(g.doc.querySelectorAll('script[src]:not([src^="e/"]), link[rel="stylesheet"]')).map((e) => e.getAttribute('src') || e.getAttribute('href'));
      t.ok(page.filter((f) => /^page\//.test(f)).length >= 12, 'index.html loads its files from page/ (' + page.length + ')');
      t.eq(Object.keys(set.files).sort(), ['index.html', 'controls.js', 'data-worker.js', 'import-worker.js', 'guide.json', 'releases.json'].concat(page).sort(), 'it has every file index.html loads');
      if (!ENGINE) t.eq(set.engine, ENGINE_ID, 'and knows its engine');
      // Of index.html and what its tags load, as in page/data-package.js: not of guide.json, even when that is newer
      const newest = Math.max(...['index.html'].concat(page).map((f) => Date.parse(set.files[f].modified)));
      const date = new Date(newest).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
      t.ok(g.doc.getElementById('ld-ver').textContent.indexOf('Page ' + date) >= 0, 'the version line has the newest date of the page\'s files (' + date + ')');
      t.eq(g.win.__ja2Missing, [], 'no file is missing');
    }
  });

  // With a stand-in for Safari's audio session, which Chrome has not. decisions/2026-12-30-music-from-other-apps.md
  test('music from other apps plays along: the audio session is "ambient"', async (t) => {
    const w = t.game.win, session = { type: 'auto' };
    Object.defineProperty(w.navigator, 'audioSession', { configurable: true, value: session });
    try {
      w.mixWithOtherApps();
      t.eq(session.type, 'ambient', 'mixed with the music, not "playback", which stops it');
    } finally { delete w.navigator.audioSession; }
  });

  // Quotes end only when their sound has played, and the enemy encounter window waits for one: with
  // the audio stopped the game hangs (decisions/2026-12-20-resume-audio-after-app-switch.md).
  test('a touch resumes stopped audio, also "interrupted" (iOS after an app switch)', async (t) => {
    const w = t.game.win, real = w.__ja2AudioCtx;
    let calls = 0;
    w.__ja2AudioCtx = { state: 'interrupted', resume() { calls++; return Promise.resolve(); } };
    try {
      w.dispatchEvent(new w.Event('touchend'));
      t.eq(calls, 1, 'a touchend resumes an interrupted context');
      w.__ja2AudioCtx.state = 'suspended';
      w.dispatchEvent(new w.Event('pointerup'));
      t.eq(calls, 2, 'a pointerup resumes a suspended one');
      w.__ja2AudioCtx.state = 'running';
      w.dispatchEvent(new w.Event('touchend'));
      t.eq(calls, 2, 'a running one is left alone');
    } finally { w.__ja2AudioCtx = real; }
  });

  test('main menu frame', async (t) => {
    const g = t.game;
    // The German edition shows a SirTech/TopWare splash first, while the engine already reports the main menu:
    // for half a second, then it fades. Wait until the picture stays.
    let f = await g.frame(), last = null;
    for (let end = Date.now() + 20000; (!last || frameDiff(f, last).ratio > 0.001) && Date.now() < end; ) {
      await sleep(1000);
      last = f;
      f = await g.frame();
    }
    t.ok(frameStats(f).lit > 0.15, 'the main menu is drawn');
    t.ok(frameStats(f, [0, 300, 150, 300]).lit <= 0.01, 'nothing beside it (left edge black)');
    await checkFrame(t, f, 'mainmenu');
  });

  // The page enlarges the 640x480 in the middle to fill the window, as for the main menu. The splash was
  // stretched over the whole frame, so its edges were off the screen.
  test('the splash is drawn where the main menu is', async (t) => {
    const g = t.game, f = g.firstPicture, [x, y] = g.std(0, 0);
    t.ok(f, 'the first picture was caught');
    t.ok(frameStats(f, [x, y, 640, 480]).lit > 0.05, 'it is in the 640x480 in the middle');
    t.eq([[0, 0, x, f.h], [f.w - x, 0, x, f.h], [0, 0, f.w, y], [0, f.h - y, f.w, y]].map((r) => frameStats(f, r).lit), [0, 0, 0, 0], 'and nowhere else');
  });

  test('data package and game files', async (t) => {
    const FS = t.game.FS;
    const data = FS.readdir('/game/gamedata/data').filter((n) => /\.slf$/i.test(n));
    t.ok(data.length >= 20, 'the JA2 archives are in /game/gamedata/data (' + data.length + ' .slf)');
    t.ok(FS.readdir('/game').indexOf('externalized') >= 0, "the engine's own ja2.data (/game/externalized) is mounted");
    const cfg = JSON.parse(new TextDecoder().decode(FS.readFile('/userdata/.ja2/ja2.json')).replace(/^\s*\/\/.*$/gm, ''));
    t.eq(cfg.game_dir, '/game/gamedata', 'ja2.json game_dir');
    t.eq(cfg.scaling, 'LINEAR', 'ja2.json scaling');
    t.ok(FS.readdir('/userdata/.ja2').some((n) => n === 'ja2.log'), 'the engine writes ja2.log');
  });

  test('big archives read on demand', async (t) => {
    const g = t.game, FS = g.FS, dir = '/game/gamedata/data';
    for (const want of ['speech', 'npc_speech', 'maps', 'tilesets', 'anims', 'loadscreens']) {
      const name = FS.readdir(dir).find((n) => n.toLowerCase() === want + '.slf');
      t.ok(name, want + '.slf is in the data folder');
      if (!name) continue;
      const size = FS.stat(dir + '/' + name).size;
      t.ok(size > 10 * 1048576, name + ' has its full size (' + Math.round(size / 1048576) + ' MB)');
      // A read from the middle: from the in-memory package or, in lazy mode, from the copy in storage.
      const buf = new Uint8Array(65536), st = FS.open(dir + '/' + name, 'r');
      const n = FS.read(st, buf, 0, buf.length, Math.floor(size / 2));
      FS.close(st);
      t.eq(n, buf.length, name + ': a 64 KB read from the middle returns 64 KB');
      t.ok(buf.some((b) => b !== 0), name + ': with data in it');
    }
    const ver = g.doc.getElementById('ld-ver').textContent;
    t.note(/archives/i.test(ver) ? ver.match(/[^·]*archives[^·]*/i)[0].trim() : 'version line says nothing about the archives');
  });

  test('savegame bar only on the main menu', async (t) => {
    const bar = t.game.doc.getElementById('ja2-saves');
    t.ok(bar && !bar.hidden, '#ja2-saves is shown on the main menu');
  });

  test('export and import savegames', async (t) => {
    const g = t.game, w = g.win, FS = g.FS;
    // A copy of the test save with an old date, to take out and bring back through the ZIP.
    const copy = 'test-copy.sav', old = Date.UTC(2026, 0, 2, 3, 4, 6);
    FS.writeFile(SAVES + '/' + copy, FS.readFile(SAVES + '/' + SAVE.file));
    FS.utime(SAVES + '/' + copy, old, old);
    // The export downloads through an <a download>: take the blob instead.
    let href = null;
    const click = w.HTMLAnchorElement.prototype.click;
    w.HTMLAnchorElement.prototype.click = function () { if (this.download) href = this.href; else click.call(this); };
    try { g.doc.querySelector('#ja2-saves [data-act=export]').click(); }
    finally { w.HTMLAnchorElement.prototype.click = click; }
    t.ok(href, 'export started a download');
    if (!href) return;
    const zipBuf = await (await w.fetch(href)).arrayBuffer();
    const entries = readZip(zipBuf);
    const names = entries.map((e) => e.name).sort(), local = g.saves().sort();
    t.eq(names, local, 'the ZIP holds every file of the saves folder');
    const e = entries.find((x) => x.name === copy);
    t.ok(e && e.mtime === old, 'the ZIP keeps the exact mtime (' + (e && e.mtime) + ')');
    // Take the copy out, import the ZIP: it comes back with its date; the others are here already.
    FS.unlink(SAVES + '/' + copy);
    let synced = 0;
    const sync = w.__ja2Sync;
    w.__ja2Sync = function () { synced++; return sync.apply(this, arguments); };
    importSaves(g, [new w.File([zipBuf], 'export.zip', { type: 'application/zip' })]);
    await waitFor(() => { try { return FS.stat(SAVES + '/' + copy); } catch (x) { return false; } }, 10000, copy + ' to come back');
    t.eq(FS.stat(SAVES + '/' + copy).mtime.getTime(), old, 'imported with its own mtime');
    t.eq(FS.readFile(SAVES + '/' + copy).length, FS.readFile(SAVES + '/' + SAVE.file).length, 'same size');
    w.__ja2Sync = sync;
    t.ok(synced > 0, 'the import flushes the saves (__ja2Sync)');
    const msg = g.doc.getElementById('toast').textContent;
    t.ok(/1 file imported/.test(msg) && /already here/.test(msg), 'the notice says what was imported (' + msg + ')');
    t.ok(!g.doc.getElementById('ja2-same'), 'and nothing was asked');
    removeTestFiles(g);
    t.eq(await flush(g), null, 'flush after cleanup');
  });

  // decisions/2026-12-13-savegame-export-import.md: an import never replaces a savegame without asking.
  test('an import asks before it replaces a savegame', async (t) => {
    const g = t.game, w = g.win, FS = g.FS, name = 'test-same.sav', beside = 'test-same-from-import.sav';
    const here = Date.UTC(2026, 0, 5), newer = Date.UTC(2026, 0, 9), older = Date.UTC(2026, 0, 1);
    const read = (n) => { try { return FS.readFile(SAVES + '/' + n, { encoding: 'utf8' }); } catch (e) { return null; } };
    const box = () => g.doc.getElementById('ja2-same'), toast = () => g.doc.getElementById('toast').textContent;
    const come = async (text, mtime, how) => {
      g.doc.getElementById('toast').textContent = '';
      importSaves(g, [new w.File([text], name, { lastModified: mtime }), new w.File(['fresh'], 'test-fresh.sav', { lastModified: mtime })]);
      if (how) {
        await waitFor(box, 5000, 'the question');
        t.eq(read(name), 'mine', how + ': nothing is touched before the answer');
        box().querySelector('[data-how="' + how + '"]').click();
      }
      await waitFor(toast, 5000, 'the notice');
      return toast();
    };
    const reset = () => { removeTestFiles(g); FS.writeFile(SAVES + '/' + name, 'mine'); FS.utime(SAVES + '/' + name, here, here); };
    try {
      reset();
      await come('theirs', newer, 'cancel');
      t.eq([read(name), read('test-fresh.sav')], ['mine', null], 'Cancel imports nothing');
      await come('theirs', newer, 'skip');
      t.eq([read(name), read(beside), read('test-fresh.sav')], ['mine', null, 'fresh'], 'Leave out: only the others');
      await come('theirs', older, 'both');
      t.eq([read(name), read(beside)], ['mine', 'theirs'], 'Keep both: the imported one beside it');
      t.eq(FS.stat(SAVES + '/' + beside).mtime.getTime(), older, 'with its own date');
      const again = await come('theirs', older, 'both');
      t.eq(g.saves().filter((n) => /^test-same/.test(n)).length, 2, 'the same import again adds nothing (' + again + ')');
      await come('others', older, 'both');
      t.eq(read('test-same-from-import.2.sav'), 'others', 'another one gets a number');
      reset();
      await come('theirs', newer, 'replace');
      t.eq([read(name), FS.stat(SAVES + '/' + name).mtime.getTime()], ['theirs', newer], 'Replace: the imported one, with its date');
      reset();
      await come('theirs', older, 'replace');
      t.ok(read(name) === 'theirs' && FS.stat(SAVES + '/' + name).mtime.getTime() > here, 'an older one counts as saved now, so the backup keeps it');
      reset();
      await come('mine', newer, null);
      t.ok(!box() && read(name) === 'mine', 'the same content is not asked about');
    } finally {
      if (box()) box().querySelector('[data-how="cancel"]').click();
      removeTestFiles(g);
      await flush(g);
    }
  });

  test('options screen: size settings, log button, frame', async (t) => {
    const g = t.game;
    await g.click(...menuButton(g, MENU.PREFERENCES));
    await g.waitScreen(SCREEN.OPTIONS);
    const scale = g.doc.getElementById('ja2-scale');
    t.ok(scale && !scale.hidden, '#ja2-scale is shown on the options screen');
    t.ok(g.doc.getElementById('ja2-saves').hidden, 'the savegame bar is hidden off the main menu');
    // Without the music slider: where it stands is a saved setting, and without one (a fresh browser) the
    // engine starts at 0 since 2026-12-20. In the 640x480 screen: x 137-180, y 125-400.
    const [mx, my] = g.std(137, 125);
    await checkFrame(t, await g.frame(), 'options', { ignore: [mx, my, 43, 275] });
    // The scale for the next start: stored, marked; then back to 1×.
    const factors = Array.from(scale.querySelectorAll('[data-scale]')).map((b) => +b.dataset.scale);
    t.ok(factors.length >= 2 && factors[0] === 1, 'scale factors offered: ' + factors.join(', '));
    const other = scale.querySelector('[data-scale]:not([data-scale="1"])');
    if (other) {
      other.click();
      t.eq(g.win.localStorage.getItem('ja2_scale'), other.dataset.scale, 'a factor is stored for the next start');
      t.ok(scale.querySelector('[data-scale="' + other.dataset.scale + '"]').classList.contains('on'), 'and marked');
      scale.querySelector('[data-scale="1"]').click();
      t.ok(+(g.win.localStorage.getItem('ja2_scale') || 1) === 1, 'back to 1×');
    }
    // The controls' own size, at once and without touching the map's.
    const sizes = Array.from(scale.querySelectorAll('[data-controls]')).map((b) => +b.dataset.controls), size = (f) => scale.querySelector('[data-controls="' + f + '"]');
    t.ok(sizes[0] === 1 && sizes.indexOf(1.5) > 0, 'sizes for the controls offered: ' + sizes.join(', '));
    size(1.5).click();
    t.eq([g.win.localStorage.getItem('ja2_controls'), g.win.controlsSize.get(), size(1.5).classList.contains('on'), size(1).classList.contains('on')], ['1.5', 1.5, true, false], 'stored, in use, marked');
    t.eq(+g.win.localStorage.getItem('ja2_scale'), 1, 'the map keeps its own');
    size(1).click();
    t.eq([g.win.controlsSize.get(), size(1).classList.contains('on')], [1, true], 'back to 1×');
    // Shots and throws at both levels, or only at the one shown: told to the engine at once, remembered.
    const aim = (k) => scale.querySelector('[data-aim=' + k + ']'), key = () => g.win.localStorage.getItem('ja2_aim');
    const told = [], M = g.win.Module, tell = M._ja2_aim_any_level;
    M._ja2_aim_any_level = (on) => { told.push(on); tell(on); };
    try {
      t.ok(shown(aim('both')) && aim('both').classList.contains('on') && key() === null, 'both levels at first');
      aim('shown').click();
      t.eq([told, key(), aim('shown').classList.contains('on'), aim('both').classList.contains('on')], [[0], 'shown', true, false], 'only the level shown');
      aim('both').click();
      t.eq([told, key(), aim('both').classList.contains('on')], [[0, 1], null, true], 'and back');
    } finally { M._ja2_aim_any_level = tell; }
    // The releases, as in releases.json. The question before an update: test_update.mjs.
    const releases = await (await g.win.fetch('releases.json')).json(), news = scale.querySelector('[data-act=new]');
    t.eq(news.textContent, 'What\u2019s new', 'a button for the releases');
    news.click();
    const list = await waitFor(() => g.doc.querySelector('#ja2-new h3') && g.doc.getElementById('ja2-new'), 5000, '#ja2-new');
    t.eq(list.querySelectorAll('h3').length, releases.length, 'every release is listed');
    t.ok(!shown(list.querySelector('[data-act=update]')), 'and nothing to update');
    list.querySelector('[data-act=close]').click();
    t.ok(!g.doc.getElementById('ja2-new'), 'Close removes the list');
    // The engine log in a frame over the game.
    const logBtn = Array.from(scale.querySelectorAll('button')).find((b) => /log/i.test(b.textContent));
    t.ok(logBtn, 'a log button on the options screen');
    if (logBtn) {
      logBtn.click();
      const box = await waitFor(() => g.doc.getElementById('ja2-log'), 5000, '#ja2-log');
      // The page reads ja2.log straight from the engine's filesystem into a <pre> (logView in page/options.js).
      const pre = box.querySelector('pre');
      t.ok(pre && /ja2|stracciatella|log/i.test(pre.textContent) && !/cannot read/.test(pre.textContent), 'the log text');
      box.querySelector('[data-act=close]').click();
      t.ok(!g.doc.getElementById('ja2-log'), 'Close removes the log view');
    }
    // Back with Done (Options_Screen.cc: 469, 438). Not Escape: the options screen leaves on its
    // key-down, and the main menu then quits on the key-up.
    await g.click(...g.std(469 + 50, 438 + 12));
    await g.waitScreen(SCREEN.MAINMENU);
  });

  // The menu looked for savegames only when it came up: after an import into an empty game "Continue" stayed
  // grey until a restart. decisions/2026-12-13-savegame-export-import.md
  test('the first savegame that is imported wakes "Continue" without a restart', async (t) => {
    const g = t.game, w = g.win, FS = g.FS;
    await sleep(1000);
    const all = g.saves().map((n) => ({ n, data: FS.readFile(SAVES + '/' + n), at: FS.stat(SAVES + '/' + n).mtime.getTime() }));
    const save = all.find((f) => f.n === SAVE.file);
    try {
      all.forEach((f) => FS.unlink(SAVES + '/' + f.n));
      await g.click(...menuButton(g, MENU.PREFERENCES));             // the menu comes up anew, now without savegames
      await g.waitScreen(SCREEN.OPTIONS);
      await sleep(500);
      await g.click(...g.std(469 + 50, 438 + 12));
      await g.waitScreen(SCREEN.MAINMENU);
      await sleep(1000);
      await g.click(...menuButton(g, MENU.LOAD));
      await sleep(1500);
      if (!t.eq(w.__ja2Screen, SCREEN.MAINMENU, 'without a savegame, Continue does nothing')) return;
      importSaves(g, [new w.File([save.data], 'test-first.sav', { lastModified: save.at })]);
      await waitFor(() => g.saves().includes('test-first.sav'), 5000, 'the import');
      await sleep(500);
      await g.click(...menuButton(g, MENU.LOAD));
      await g.waitScreen(SCREEN.SAVE_LOAD);
      await sleep(1500);
      await g.click(...g.std(320 + 100, 438 + 12));                  // Cancel
      await g.waitScreen(SCREEN.MAINMENU);
      t.ok(true, 'after the import it opens the load screen');
    } finally {
      removeTestFiles(g);
      all.forEach((f) => { FS.writeFile(SAVES + '/' + f.n, f.data); FS.utime(SAVES + '/' + f.n, f.at, f.at); });
      await flush(g);
    }
  }, { timeout: 60000 });

  test('load a savegame with the mouse', async (t) => {
    const g = t.game;
    await loadTestSave(t, g, 'click');
    t.note('screens: ' + g.screens.slice(-6).join(' → '));
    t.eq(seriousErrors(g), [], 'no serious errors');
  }, { timeout: 150000 });

  test('strategic map after loading: frame, guide', async (t) => {
    const g = t.game;
    await checkFrame(t, await g.frame(), 'map', { maxRatio: 0.02 });
    t.eq(g.win.__ja2Guide.current() && g.win.__ja2Guide.current().replace(/_.*/, ''), SAVE.sector, 'the guide knows the sector from the game state');
    const btn = g.doc.getElementById('ja2-guide-btn');
    t.ok(shown(btn), 'the guide button is shown on the strategic map');
    await toTactical(g);
  }, { timeout: 60000 });

  test('tactical screen: frame, panel, guide sector', async (t) => {
    const g = t.game;
    const f = await g.frame();
    t.ok(frameStats(f, [0, f.h - 120, f.w, 120]).lit > 0.3, 'the bottom panel is drawn');
    t.ok(frameStats(f, [0, 0, f.w, f.h - 160]).lit > 0.3, 'the battlefield is drawn');
    // Animations (water, idle mercs, the clock) differ from run to run: compare loosely.
    await checkFrame(t, f, 'tactical', { maxRatio: 0.06 });
    const guide = g.win.__ja2Guide;
    t.ok(guide, 'guide.js is loaded');
    if (guide) t.eq(guide.current() && guide.current().replace(/_.*/, ''), SAVE.sector, 'the guide knows the sector from the game state');
    const btn = g.doc.getElementById('ja2-guide-btn');
    t.ok(shown(btn), 'the guide button is shown on the tactical screen');
  });

  test('game state: sector, battle, mercs on screen', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    t.eq(st.screen, SCREEN.GAME, 'screen');
    t.eq([st.sector, st.level], [SAVE.sector, 0], 'sector and level');
    t.ok(st.battle && st.ourTurn, 'turn-based battle, our turn');
    t.ok(st.minute > 0, 'game clock ' + st.minute);
    t.eq(st.mercs.length, 5, 'five mercs in the sector');
    const sel = st.mercs.filter((m) => m.sel);
    t.eq(sel.map((m) => m.name), ['Blood'], 'Blood is selected');
    const on = st.mercs.filter((m) => m.pos);
    t.ok(on.length >= 1, on.length + ' of them on screen');
    t.ok(on.every((m) => m.pos.x >= 0 && m.pos.x < g.canvas.width && m.pos.y >= 0 && m.pos.y < g.canvas.height - 120), 'inside the battlefield');
    t.note(st.mercs.map((m) => m.name + (m.pos ? '@' + m.pos.x + ',' + m.pos.y : '')).join(' '));
    t.eq(st.touchMenu, null, 'no touch menu with the mouse');
  });

  test('live game data: people, quests, secret places', async (t) => {
    const g = t.game, M = g.win.Module;
    if (typeof M._ja2_world_report !== 'function') return t.note('this engine has no world report');
    t.eq(M._ja2_world_report(), 1, 'report built');
    const w = JSON.parse(g.win.__ja2World);
    t.note(g.win.__ja2World.length + ' bytes, ' + w.people.length + ' people');
    const team = w.people.filter((p) => p.team);
    t.eq(team.map((p) => p.name).sort(), ['Blood', 'Igor', 'Ira', 'Mud66', 'Wolf'], 'the team');
    t.ok(team.every((p) => p.sector === SAVE.sector), 'all in ' + SAVE.sector);
    const rpc = w.people.filter((p) => p.kind === 'rpc' && p.sector);
    t.ok(rpc.length >= 10, rpc.length + ' recruitable characters placed on the map');
    const by = (n) => w.people.find((p) => p.name === n) || {};
    t.eq(by('Miguel').sector, 'A10', 'Miguel in Omerta\'s basement sector');
    t.eq(by('Pablo').sector, SAVE.sector, 'Pablo at the airport');
    t.eq(w.quests.length, 30, 'all quest slots');
    t.eq(w.quests.filter((q) => q.state).map((q) => q.name + ':' + q.state), ['Deliver Letter:2', 'Food Route:1'], 'the quests started in the test save');
    t.eq(w.secrets.map((s) => s.sector), ['J9', 'K4', 'D2', 'D15', 'I8', 'N4'], 'the secret places');
    t.eq(w.minute, g.win.__ja2GameState.minute, 'same clock as the game state');
    const here = w.enemies.find((e) => e.sector === SAVE.sector && !e.level);
    t.ok(here && here.troops + here.elites + here.admins > 0, 'enemies in ' + SAVE.sector + ', where the battle is: ' + JSON.stringify(here));
    t.ok(w.enemies.length > 30, w.enemies.length + ' sectors with enemies');
    t.ok(w.enemies.some((e) => e.cats > 0), 'bloodcats somewhere');
    t.eq(w.items && w.items.sector, SAVE.sector, 'items of the loaded sector');
    t.ok(w.items.list.length > 0 && w.items.list.every((i) => i.name && i.n > 0), w.items.list.length + ' items with names: ' + w.items.list.map((i) => i.name).join(', '));
    if (!w.facts) return t.note('this engine reports no facts');
    t.ok(w.facts.indexOf(13) >= 0, 'fact 13 (Fatima read the letter) is set: ' + w.facts.join(' '));
    if (typeof M._ja2_sector_items !== 'function') return t.note('this engine has no items of other sectors');
    t.ok(w.facts.indexOf(294) >= 0 && w.facts.indexOf(170) < 0, 'worked out afresh: Doreen alive (294), the queen not dead (170)');
    const B13 = 1 * 16 + 12, P3 = 15 * 16 + 2;
    t.eq(M._ja2_sector_items(B13, 0), 1, 'items of B13, the loaded sector');
    t.eq(JSON.parse(g.win.__ja2Items).list.length, w.items.list.length, 'the same as in the report');
    t.eq(M._ja2_sector_items(P3, 0), 0, 'none for the palace (P3), never entered');
  });

  test('item marks on the tactical screen', async (t) => {
    const g = t.game, M = g.win.Module;
    if (typeof M._ja2_mark_items !== 'function') return t.note('this engine has no item marks');
    t.eq(g.win.__ja2GameState.itemMarks, null, 'none while off');
    M._ja2_mark_items(1);
    const marks = await waitFor(() => g.win.__ja2GameState.itemMarks, 5000, 'the marks in the game state');
    t.ok(marks.length >= 1 && marks.every((m) => m.x >= 0 && m.x < g.canvas.width && m.y >= 0 && m.y < g.canvas.height - 120 && m.k), 'on the battlefield: ' + JSON.stringify(marks));
    await waitFor(() => g.doc.querySelectorAll('#ja2-marks i').length === marks.length, 3000, 'the guide to draw them');
    t.ok(marks.every((m) => typeof m.name === 'string' && m.n > 0 && m.more >= 0), 'each with the name of what lies there');
    const named = marks.find((m) => m.name && !m.money), label = (m) => m.name.slice(0, 18);
    t.ok(named && Array.from(g.doc.querySelectorAll('#ja2-marks b')).some((b) => b.textContent.indexOf(label(named)) === 0), 'and the label on the battlefield: ' + (named && named.name));
    t.ok(shown(g.doc.getElementById('ja2-marks-off')), 'the button to turn them off');
    g.doc.getElementById('ja2-marks-off').click();
    await waitFor(() => g.win.__ja2GameState.itemMarks === null, 5000, 'the marks to go');
    t.ok(!shown(g.doc.getElementById('ja2-marks-off')), 'and the button');
  });

  // decisions/2026-12-29-jump-to-items.md: the list of what the marks are about; a tap brings the view there.
  test('the list of the marked items goes to where one lies', async (t) => {
    const g = t.game, d = g.doc, M = g.win.Module, st = () => g.win.__ja2GameState, q = (s) => d.querySelector('#ja2-field ' + s);
    if (typeof M._ja2_look_at_tile !== 'function') return t.note('this engine cannot show a place');
    M._ja2_mark_items(1);
    await waitFor(() => shown(q('[data-field=items]')), 5000, 'the button with the number of items');
    M._ja2_world_report();
    const list = JSON.parse(g.win.__ja2World).items.list.filter((i) => i.trap || i.vis !== 1);
    t.eq(st().itemsLeft, list.length, 'the state counts what the marks are about in the whole sector');
    t.ok(q('[data-field=items]').textContent.indexOf(list.length + ' item') === 0, 'so does the button: ' + q('[data-field=items]').textContent);
    if (!q('[data-spot]')) q('[data-field=items]').click();
    const rows = Array.from(d.querySelectorAll('#ja2-field [data-spot]'));
    t.ok(rows.length > 0 && !q('.row[data-tip]'), rows.length + ' rows, in place of the tips');
    const key = rows[0].dataset.spot, name = key.split('|')[0], places = list.filter((i) => i.name === name).map((i) => i.grid);
    rows[0].click();
    await waitFor(() => st().look && st().look.grid !== undefined, 5000, 'the engine to show the place');
    await sleep(700);
    const l = st().look;
    t.ok(places.indexOf(l.grid) >= 0, name + ' lies there: ' + l.grid);
    t.ok(l.x > 60 && l.x < g.canvas.width - 60 && l.y > 60 && l.y < g.canvas.height - 200, 'well inside the battlefield: ' + l.x + ',' + l.y);
    t.ok(st().itemMarks.some((m) => m.x === l.x && m.y === l.y), 'on the item\'s own mark');
    t.ok(shown(d.getElementById('ja2-look')) && d.getElementById('ja2-look').textContent.indexOf(name) === 0, 'the ring with its name: ' + d.getElementById('ja2-look').textContent);
    t.eq([M._ja2_look_at_tile(-1, 0, 0), M._ja2_look_at_tile(160 * 160, 0, 0)], [0, 0], 'no place outside the map');
    await waitFor(() => !st().look, 3000, 'the ring to go');
    d.getElementById('ja2-marks-off').click();
    await waitFor(() => st().itemMarks === null && st().itemsLeft === null, 5000, 'the marks to go');
    t.ok(!q('[data-field=items]') || !shown(q('[data-field=items]')), 'and their list');
    if (q('.list')) q('.top').click();                       // folded, as the next tests find it
  });

  test('guide with live game data', async (t) => {
    const g = t.game, M = g.win.Module, btn = g.doc.getElementById('ja2-guide-btn');
    if (typeof M._ja2_world_report !== 'function') return t.note('this engine has no world report');
    btn.click();
    const box = await waitFor(() => { const b = g.doc.getElementById('ja2-guide'); return b && b.querySelector('.entry') && b; }, 5000, 'the guide overlay');
    const cb = box.querySelector('[data-cat="*live"]');
    t.ok(cb, 'the switch is offered');
    cb.checked = true;
    cb.dispatchEvent(new g.win.Event('change', { bubbles: true }));
    const here = box.querySelector('.entry .live');
    const names = here ? Array.from(here.querySelectorAll('.nm')).map((e) => e.textContent) : [];
    t.ok(names.indexOf('Pablo') >= 0 && names.indexOf('Blood') < 0, 'who is here in ' + SAVE.sector + ', the team left out: ' + names.join(', '));
    const entry = box.querySelector('.entry').textContent;
    t.ok(/Enemies here now/.test(entry) && /Items \(/.test(entry), 'enemies and items in the entry');
    box.querySelector('[data-s="A9"]').dispatchEvent(new g.win.MouseEvent('click', { bubbles: true }));
    if (JSON.parse(g.win.__ja2World).facts) t.ok(/1 hint is done/.test(box.querySelector('.entry').textContent) && !box.querySelector('[data-tip="omerta-letter"]'), 'Omerta: the letter tip is done (quest 0 done in the test save)');
    box.querySelector('[data-tab=people]').click();
    t.ok(/Can be recruited/.test(box.querySelector('.entry').textContent), 'the People tab');
    box.querySelector('[data-tab=quests]').click();
    t.ok(/In progress \(1\)/.test(box.querySelector('.entry').textContent), 'the Quests tab');
    const cb2 = box.querySelector('[data-cat="*live"]');
    cb2.checked = false;
    cb2.dispatchEvent(new g.win.Event('change', { bubbles: true }));
    g.win.__ja2Guide.close();
    await sleep(200);
    t.ok(!g.doc.getElementById('ja2-guide'), 'closed');
  });

  test('guide overlay opens at the current sector', async (t) => {
    const g = t.game, btn = g.doc.getElementById('ja2-guide-btn');
    if (!btn) return t.fail('no guide button');
    btn.click();
    const box = await waitFor(() => { const b = g.doc.getElementById('ja2-guide'); return shown(b) && b; }, 5000, 'the guide overlay');
    t.ok(!shown(btn), 'the button hides while the overlay is open');
    // guide.json loads, then the map tab renders with the current sector selected.
    await waitFor(() => new RegExp('\\b' + SAVE.sector + '\\b').test(box.innerText), 5000, 'the overlay to show ' + SAVE.sector).catch((e) => t.fail(e.message));
    g.win.__ja2Guide.close();
    await sleep(200);
    t.ok(!g.doc.getElementById('ja2-guide') && shown(btn), 'closed, the button is back');
  });

  test('quick save and quick load from the page', async (t) => {
    const g = t.game, M = g.win.Module, st = gameState(t, g);
    if (!st) return;
    t.ok(typeof M._ja2_quick_save === 'function' && typeof M._ja2_quick_load === 'function', 'the engine exports _ja2_quick_save and _ja2_quick_load');
    t.ok(st.canSave && st.canLoad, 'the state says both are possible here');
    const p = SAVES + '/QuickSave.sav', since = Date.now() - 1000;
    t.eq(M._ja2_quick_save(), 1, 'quick save accepted');
    await waitFor(() => { try { return g.FS.stat(p).mtime.getTime() >= since; } catch (e) { return false; } }, 15000, 'QuickSave.sav to be written');
    t.ok(g.FS.stat(p).size > 100000, 'QuickSave.sav written (' + g.FS.stat(p).size + ' bytes)');
    await waitFor(() => g.screen() === SCREEN.GAME, 15000, 'back on the tactical screen');
    await sleep(500);
    const n = g.screens.length;
    t.eq(M._ja2_quick_load(), 1, 'quick load accepted');
    await waitFor(() => g.screens.length > n, 15000, 'the load to start');
    await g.waitScreen(SCREEN.GAME, 60000);
    const after = g.win.__ja2GameState;
    t.eq([after.sector, after.level], [SAVE.sector, 0], 'back in the same sector');
    t.note('screens: ' + g.screens.slice(n).join(' → '));
    g.FS.unlink(p);
    t.eq(await flush(g), null, 'flush after cleanup');
  }, { timeout: 120000 });

  // An upload or a copy that broke off leaves a file that ends too early. Engines before patch 0032 died of it
  // while reading the list of savegames, so also at every start (decisions/2026-12-29-incomplete-savegames.md).
  test('an incomplete savegame is refused, and the running game goes on', async (t) => {
    const g = t.game, M = g.win.Module, p = SAVES + '/QuickSave.sav', all = g.FS.readFile(SAVES + '/' + SAVE.file);
    g.FS.writeFile(p, all.slice(0, Math.floor(all.length / 4)));
    try {
      const before = g.win.__ja2GameState;
      t.eq(M._ja2_quick_load(), 2, 'quick load refused, with the reason');
      await sleep(1000);
      const st = g.win.__ja2GameState;
      t.eq([st.sector, st.mercs.map((m) => m.name).join()], [before.sector, before.mercs.map((m) => m.name).join()], 'the same game as before');
      const f0 = g.frameCount;
      await sleep(500);
      t.ok(g.frameCount > f0 || !g.win.__pumpErrors, 'the engine runs on');
    } finally { g.FS.unlink(p); }
    t.eq(await flush(g), null, 'flush after cleanup');
  }, { timeout: 60000 });

  // The numbers of the sounds count from 0 in every session, and a savegame brought its old ones along: a merc
  // whose number was now the music's answered to nothing (engine patch 0033).
  test('after loading nobody is still speaking', async (t) => {
    const g = t.game, M = g.win.Module;
    M._ja2_diag();
    t.eq(JSON.parse(g.win.__ja2Diag).sel.sound, -1, 'the selected merc has no sound of an earlier session');
  });

  // decisions/2026-12-29-tips-on-the-battlefield.md: in combat folded; a tip opens level by level; the button
  // with the name brings the view to the person.
  test('the tips on the battlefield show the person they name', async (t) => {
    const g = t.game, d = g.doc, M = g.win.Module, q = (s) => d.querySelector('#ja2-field ' + s);
    await waitFor(() => shown(q('.top')), 5000, 'the button with the number of tips');
    t.ok(!q('.list'), 'folded in combat');
    q('.top').click();
    t.ok(q('[data-tip=drassen-waldo]'), 'unfolded, with the tip about the mechanic');
    q('[data-tip=drassen-waldo]').click();
    t.ok(!q('.look button'), 'no name in the first hint, no button');
    q('[data-tip=drassen-waldo]').click();
    const b = q('.look button');
    t.eq(b && b.textContent, 'Waldo', 'the second hint names him: the button');
    b.click();
    const look = await waitFor(() => g.win.__ja2GameState.look, 5000, 'the engine to show him');
    await sleep(700);
    const l = g.win.__ja2GameState.look, bfH = g.canvas.height - 140;
    t.eq(look.name, 'Waldo', 'it is him');
    // His hangar is near the map's upper edge, which stops the view on its way to the middle.
    t.ok(Math.abs(l.x - g.canvas.width / 2) < 80 && l.y > 100 && l.y < bfH - 100, 'well inside the battlefield: ' + l.x + ',' + l.y);
    t.ok(shown(d.getElementById('ja2-look')) && /Waldo/.test(d.getElementById('ja2-look').textContent), 'the ring with his name');
    M._ja2_look_at(-1, 0);
    await waitFor(() => !g.win.__ja2GameState.look, 3000, 'the ring to go');
    M._ja2_world_report();
    const away = JSON.parse(g.win.__ja2World).people.find((p) => p.name === 'Miguel');
    t.eq(M._ja2_look_at(away.id, 0), 0, 'Miguel is not here: nobody to show');
    q('.close').click(); q('.top').click();
    t.ok(!q('.list'), 'folded again');
  });

  test('saves flush and mirror (__ja2Sync)', async (t) => {
    const g = t.game, FS = g.FS;
    const p = SAVES + '/test-sync.sav';
    FS.writeFile(p, new Uint8Array([1, 2, 3]));
    g.macPuts.length = 0;
    t.eq(await flush(g), null, 'IDBFS flush');
    await waitFor(() => g.macPuts.indexOf('test-sync.sav') >= 0, 10000, 'the new file to be pushed to the Mac backup');
    // IDBFS has it: read the IndexedDB store directly.
    const inIdb = await new Promise((res) => {
      const rq = g.win.indexedDB.open('/userdata');
      rq.onsuccess = () => { try { const tx = rq.result.transaction('FILE_DATA', 'readonly'); const get = tx.objectStore('FILE_DATA').get(p); get.onsuccess = () => res(!!get.result); get.onerror = () => res(false); } catch (e) { res(false); } };
      rq.onerror = () => res(false);
    });
    t.ok(inIdb, 'the file reached IndexedDB');
    removeTestFiles(g);
    t.eq(await flush(g), null, 'flush after cleanup');
    t.ok(!g.doc.body.innerText.includes('Saving to browser storage failed'), 'no storage warning on the page');
  });

  test('m opens the strategic map, Escape goes back', async (t) => {
    const g = t.game;
    await g.press('m', 'KeyM', 77);
    await g.waitScreen(SCREEN.MAP, 20000);
    const st = gameState(t, g);
    if (st) {
      t.eq(st.screen, SCREEN.MAP, 'state: map screen');
      t.ok(st.mercs.every((m) => m.pos === null), 'no screen positions off the tactical screen');
      t.ok(typeof st.mapSel === 'string', 'the selected map sector: ' + st.mapSel);
    }
    await toTactical(g);
  }, { timeout: 60000 });

  test('no serious errors in the session', async (t) => {
    const g = t.game;
    t.eq(seriousErrors(g), [], 'serious errors');
    if (g.errors.length) t.note('all page errors: ' + g.errors.slice(0, 8).join(' | '));
  });
});

session('phone 734x393, touch, side panel', { w: 734, h: 393, query: 'side=1', touch: true }, (test) => {
  test('boots to the main menu with the side panel resolution', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    t.note('framebuffer ' + g.canvas.width + 'x' + g.canvas.height);
    t.ok(g.win.__ja2SidePanel, '__ja2SidePanel exists');
    t.ok(g.win.__ja2Controls, 'controls.js is loaded');
  });

  test('load a savegame with taps (SDL touch)', async (t) => {
    const g = t.game;
    await loadTestSave(t, g, 'tap');
    await toTactical(g);
    t.eq(seriousErrors(g), [], 'no serious errors');
  }, { timeout: 150000 });

  test('side panel: column shown and painted', async (t) => {
    const g = t.game, sp = g.win.__ja2SidePanel;
    await sleep(1000);
    t.ok(sp.active(), '__ja2SidePanel.active() on the tactical screen');
    const col = g.doc.getElementById('ja2-side');
    t.ok(col && !col.hidden, '#ja2-side is shown');
    if (!col) return;
    const ctx = col.getContext('2d'), img = ctx.getImageData(0, 0, col.width, col.height);
    let lit = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i] + img.data[i + 1] + img.data[i + 2] > 60) lit++;
    t.ok(lit / (col.width * col.height) > 0.2, 'the column has the panel pieces painted (' + (100 * lit / (col.width * col.height)).toFixed(1) + '% lit)');
    const r = col.getBoundingClientRect();
    checkOverlaps(t, g, 'one merc');
    t.ok(r.right <= g.opts.w + 1 && r.bottom <= g.opts.h + 1 && r.width > 50, 'the column fits the screen (' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ')');
    const f = await g.frame();
    await checkFrame(t, f, 'phone-tactical', { maxRatio: 0.06 });
  });

  test('a tap on the column reaches the engine (map screen button)', async (t) => {
    const g = t.game, w = g.win, col = g.doc.getElementById('ja2-side'), sp = w.__ja2SidePanel;
    // A merc is selected, so the single-merc panel is up (140 px; the team panel is 120).
    t.eq(sp.panelHeight(), 140, 'the single-merc panel is up');
    // Its map screen button (Interface_Panels.cc SM_MAPSCREEN_X/Y: team slots 498 + 91, 4) lies in the
    // third piece [389, 636) of the column; the pieces are stacked at its bottom, each centred.
    const px = 498 + 91 + 12, py = 4 + 12, a = 389, wPiece = 636 - 389;
    const u = ((col.width - wPiece) >> 1) + (px - a), v = col.height - 3 * 140 + 2 * 140 + py;
    const r = col.getBoundingClientRect(), cx = r.left + (u + 0.5) * r.width / col.width, cy = r.top + (v + 0.5) * r.height / col.height;
    const mk = () => new w.Touch({ identifier: 7, target: col, clientX: cx, clientY: cy, pageX: cx, pageY: cy, screenX: cx, screenY: cy });
    col.dispatchEvent(new w.TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [mk()], targetTouches: [mk()], changedTouches: [mk()] }));
    await sleep(120);
    col.dispatchEvent(new w.TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [mk()] }));
    await g.waitScreen(SCREEN.MAP, 20000);
    t.ok(!sp.active(), 'the side panel is off on the strategic map');
    t.ok(col.hidden, '#ja2-side is hidden off the tactical screen');
    await toTactical(g);
    t.ok(sp.active() && !col.hidden, 'back on the tactical screen, the column is back');
  }, { timeout: 60000 });

  // A one-finger tap through controls.js (it replays it to SDL once the finger lifts).
  async function tapAt(g, x, y) {
    const p = g.toClient(x, y), pt = { id: 11, x: p.x, y: p.y };
    g.touch('touchstart', [pt]);
    await sleep(90);
    g.touch('touchend', [pt]);
    await sleep(900);
  }
  // Two of our mercs standing well inside the battlefield, from the reported state.
  function mercsOnScreen(g) {
    const bfH = g.canvas.height - g.win.__ja2SidePanel.panelHeight();
    return g.win.__ja2GameState.mercs.filter((m) => m.pos && m.pos.x > 40 && m.pos.x < g.canvas.width - 60 && m.pos.y > 60 && m.pos.y < bfH - 20);
  }

  // Open ground near a merc: 80 px to the side away from the nearer edge, 70 px up.
  function groundNear(g, m) { return [m.pos.x + (m.pos.x > g.canvas.width / 2 ? -80 : 80), Math.max(40, m.pos.y - 70)]; }

  // No touch menu any more (decisions/2026-12-20-no-touch-menu.md): a tap brings the touch UI up without
  // buttons (game state: touchTarget), a second tap on the same tile is Do.
  async function moved(g, a) {
    const m = g.win.__ja2GameState.mercs.find((q) => q.id === a.id);
    return m && m.pos && Math.hypot(m.pos.x - a.pos.x, m.pos.y - a.pos.y) > 20;
  }

  test('a tap on open ground brings the touch UI up without buttons; a tap on another merc selects him', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    const on = mercsOnScreen(g), a = on.find((m) => m.sel) || on[0], b = on.find((m) => m !== a);
    if (!t.ok(a && b, 'two mercs on screen')) return;
    if (!a.sel) await tapAt(g, a.pos.x, a.pos.y - 10);
    await tapAt(g, ...groundNear(g, a));
    const now = g.win.__ja2GameState;
    t.eq(now.touchTarget, 'move', 'the tap has a target (move)');
    t.eq(now.touchMenu, null, 'no buttons');
    t.ok(!(await moved(g, a)), a.name + ' stays where he is');
    await tapAt(g, b.pos.x, b.pos.y - 10);
    t.eq(g.win.__ja2GameState.mercs.filter((m) => m.sel).map((m) => m.name), [b.name], b.name + ' is selected');
  });

  test('a second tap on the same tile is Do: the merc walks there', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    const a0 = mercsOnScreen(g)[0];
    if (!t.ok(a0, 'a merc on screen')) return;
    await tapAt(g, a0.pos.x, a0.pos.y - 10);
    const a = g.win.__ja2GameState.mercs.find((m) => m.id === a0.id);
    const bfH = g.canvas.height - g.win.__ja2SidePanel.panelHeight(), side = a.pos.x > g.canvas.width / 2 ? -1 : 1;
    const spots = [[80 * side, -70], [80 * side, 50], [-80 * side, -70], [-80 * side, 50], [40 * side, -100]]
      .map(([dx, dy]) => [a.pos.x + dx, a.pos.y + dy]).filter(([x, y]) => x > 40 && x < g.canvas.width - 60 && y > 40 && y < bfH - 20);
    let went = false;
    for (const [x, y] of spots) {
      await tapAt(g, x, y);                      // slower than a double tap: the engine's own second tap
      await tapAt(g, x, y);
      await sleep(1200);
      if (await moved(g, a)) { went = true; break; }
    }
    t.note('spots tried: ' + JSON.stringify(spots));
    t.ok(went, a.name + ' walked to one of them');
  }, { timeout: 60000 });

  // The long press (decisions/2026-12-20-long-press-on-the-battlefield.md): controls.js replays the
  // touch after 0.2 s, finger still down, with the engine's hook armed in between (ja2_long_press, Touch_UI.cc).
  const UI = { MOVE: 2, ACTION: 3, MENU: 4 };
  async function longPressAt(g, x, y) {
    const p = g.toClient(x, y), pt = { id: 12, x: p.x, y: p.y };
    g.touch('touchstart', [pt]);
    await sleep(450);
    g.touch('touchend', [pt]);
    await sleep(1200);
  }
  // A spot on the battlefield far from x (framebuffer px): the other half, a third down.
  function farFrom(g, x) { return [x > g.canvas.width / 2 ? 60 : g.canvas.width - 80, Math.round((g.canvas.height - g.win.__ja2SidePanel.panelHeight()) / 3)]; }

  // Taps there until the state is as wanted (a tap can be lost to a frame); returns the taps made, 0 if it never was.
  async function tapUntil(g, [x, y], done) {
    for (let n = 1; n <= 3; n++) {
      await tapAt(g, x, y);
      if (done(g.win.__ja2GameState)) return n;
    }
    return 0;
  }

  test('long press on the selected merc: the movement menu; a tap beside it closes it', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    if (!t.ok(typeof g.win.Module._ja2_long_press === 'function', 'the engine has the long press hook')) return;
    const on = mercsOnScreen(g), a = on.find((m) => m.sel) || on[0];
    if (!t.ok(a, 'a merc on screen')) return;
    if (!a.sel) await tapAt(g, a.pos.x, a.pos.y - 10);
    await longPressAt(g, a.pos.x, a.pos.y - 10);
    const now = g.win.__ja2GameState;
    t.eq(now.uiMode, UI.MENU, 'MENU_MODE: the movement menu is open');
    t.eq(now.touchMenu, null, 'no touch menu');
    t.ok(now.mercs.find((m) => m.id === a.id).sel, a.name + ' stays selected');
    const taps = await tapUntil(g, farFrom(g, a.pos.x), (st) => st.uiMode === UI.MOVE);
    t.ok(taps > 0 && taps <= 3, 'a tap beside the menu closes it (move mode), taps needed: ' + taps);
  });

  test('long press on another merc of ours: his assignment menu; a tap beside it closes it', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    const on = mercsOnScreen(g), a = on.find((m) => m.sel), b = on.find((m) => !m.sel);
    if (!t.ok(a && b, 'a selected merc and another on screen')) return;
    await longPressAt(g, b.pos.x, b.pos.y - 10);
    const now = g.win.__ja2GameState;
    t.ok(now.assignMenu, 'the assignment menu is open (' + b.name + ' holds no first aid kit)');
    t.eq(now.mercs.filter((m) => m.sel).map((m) => m.name), [a.name], a.name + ' stays selected');
    const taps = await tapUntil(g, farFrom(g, b.pos.x), (st) => !st.assignMenu);
    t.ok(taps > 0 && taps <= 3, 'a tap beside it closes it, taps needed: ' + taps);
  });

  test('long press on open ground is a plain tap: the touch UI comes up, nobody walks', async (t) => {
    const g = t.game, st = gameState(t, g);
    if (!st) return;
    const a = mercsOnScreen(g).find((m) => m.sel) || mercsOnScreen(g)[0];
    if (!t.ok(a, 'a merc on screen')) return;
    if (!a.sel) await tapAt(g, a.pos.x, a.pos.y - 10);
    await longPressAt(g, ...groundNear(g, a));
    t.eq(g.win.__ja2GameState.touchTarget, 'move', 'the tap has a target');
    t.ok(!(await moved(g, a)), a.name + ' did not walk');
  }, { timeout: 30000 });

  test('two fingers drag the battlefield (controls.js scroller in the pump)', async (t) => {
    const g = t.game, c = g.canvas, bfH = c.height - g.win.__ja2SidePanel.panelHeight();
    const before = await g.frame();
    // From right of and below the battlefield's middle toward its top left; controls.js turns the
    // drag into arrow keys that it times by wrapping Module._ja2_pump_frame.
    const from = g.toClient(Math.round(c.width * 0.8), Math.round(bfH * 0.7)), to = g.toClient(Math.round(c.width * 0.3), Math.round(bfH * 0.3));
    const at = (k) => { const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k;
      return [{ id: 3, x: x - 30, y }, { id: 4, x: x + 30, y }]; };
    g.touch('touchstart', at(0));
    for (let i = 1; i <= 10; i++) { await sleep(30); g.touch('touchmove', at(i / 10)); }
    g.touch('touchend', at(1), at(1));
    await sleep(2500);
    const after = await g.frame();
    const d = frameDiff(after, before, [0, 20, c.width, bfH - 40]);
    t.ok(d.ratio > 0.3, 'the battlefield moved (' + (d.ratio * 100).toFixed(1) + '% of its pixels changed)');
  });

  // decisions/2026-12-31-second-swipe-while-the-map-scrolls.md
  test('two swipes, the second one while the map still scrolls: it moves by both', async (t) => {
    const g = t.game, c = g.canvas, k = c.width / c.getBoundingClientRect().width, D = 80;   // D: framebuffer px, two fingers up or down
    const at = (n, id, dy) => [0, 60].map((dx, i) => ({ id: id + i, x: c.getBoundingClientRect().left + 200 + dx, y: 190 - n * dy / k / 2 }));
    const swipe = (id, dy) => { g.touch('touchstart', at(-1, id, dy)); g.touch('touchmove', at(1, id, dy)); g.touch('touchend', at(1, id, dy), at(1, id, dy)); };
    // How far the mercs who stay on screen went up while fn ran.
    const shift = async (fn) => {
      const was = g.win.__ja2GameState.mercs;
      await fn(); await sleep(900);
      const now = g.win.__ja2GameState.mercs, d = was.map((m) => { const q = now.find((x) => x.id === m.id); return m.pos && q.pos ? m.pos.y - q.pos.y : null; }).filter((x) => x != null);
      return d.length ? d[0] : null;
    };
    g.win.Module._ja2_look_at(g.win.__ja2GameState.mercs.find((m) => m.sel).id, 0);
    await sleep(1500);
    g.win.Module._ja2_look_at(-1, 0);
    await sleep(300);
    const one = await shift(() => swipe(21, D));
    t.ok(Math.abs(one - D) <= 20, 'one swipe up: ' + one + ' px of ' + D);
    const back = await shift(() => swipe(23, -D));
    t.ok(Math.abs(back + D) <= 20, 'and back: ' + back);
    const two = await shift(async () => { swipe(25, D); await sleep(20); swipe(27, D); });
    t.ok(Math.abs(two - 2 * D) <= 20, 'two in a row: ' + two + ' px of ' + 2 * D);
    await shift(async () => { swipe(29, -D); await sleep(900); swipe(31, -D); });
  });

  test('a finger that came into another one\'s drag does nothing in the game once that is over', async (t) => {
    const g = t.game, a = mercsOnScreen(g).find((m) => m.sel) || mercsOnScreen(g)[0];
    if (!t.ok(a, 'a merc on screen')) return;
    await g.press('Escape', 'Escape', 27);
    await sleep(500);
    const css = ([x, y], id) => { const p = g.toClient(x, y); return { id, x: p.x, y: p.y }; };
    const [fx, fy] = farFrom(g, a.pos.x), side = fx < g.canvas.width / 2 ? 1 : -1;
    const b = css(groundNear(g, a), 42), from = css([fx, fy], 41), to = css([fx + 60 * side, fy + 60], 41);
    const say = () => { const s = g.win.__ja2GameState; return { target: s.touchTarget, ui: s.uiMode, sel: s.mercs.filter((m) => m.sel).map((m) => m.name).join() }; };
    g.touch('touchstart', [from]); g.touch('touchmove', [to]);
    await sleep(300);
    g.touch('touchstart', [to, b], [b]);
    g.touch('touchend', [to, b], [to]);
    await sleep(900);
    const before = say();
    t.eq(before.target, null, 'no target after the drag');
    g.touch('touchmove', [{ ...b, x: b.x + 6 }]);
    await sleep(200);
    g.touch('touchend', [{ ...b, x: b.x + 6 }]);
    await sleep(900);
    t.eq(say(), before, 'nothing changed when the other finger moved and lifted');
  });

  test('quick save and quick load buttons (touch)', async (t) => {
    const g = t.game, d = g.doc, box = d.getElementById('ja2-quick');
    t.ok(box && shown(box), 'the buttons are shown on the tactical screen');
    if (!box) return;
    const [save, load] = box.querySelectorAll('button');
    const p = SAVES + '/QuickSave.sav', since = Date.now() - 1000;
    try { g.FS.unlink(p); } catch (e) {}
    g.win.__ja2Controls.update();
    t.ok(!save.disabled, 'Save is enabled (the state says canSave)');
    t.ok(load.disabled, 'Load is disabled without a QuickSave.sav');
    save.click();
    await waitFor(() => { try { return g.FS.stat(p).mtime.getTime() >= since; } catch (e) { return false; } }, 15000, 'QuickSave.sav to be written');
    await waitFor(() => /saved/i.test(d.getElementById('toast').textContent), 5000, 'the toast').catch((e) => t.fail(e.message));
    await waitFor(() => g.screen() === SCREEN.GAME, 15000, 'back on the tactical screen');
    await waitFor(() => !load.disabled, 5000, 'Load to be enabled').catch((e) => t.fail(e.message));
    const n = g.screens.length, was = load.getBoundingClientRect();
    load.click();
    const now = load.getBoundingClientRect(), under = d.elementFromPoint(was.left + was.width / 2, was.top + was.height / 2);
    t.ok(Math.abs(now.left - was.left) < 1 && Math.abs(now.width - was.width) < 1 && load.contains(under), 'Load stays under the finger while it asks');
    t.ok(load.classList.contains('arm') && /load\?/i.test(load.textContent), 'the first tap asks ("Load?")');
    await sleep(800);
    t.eq(g.screens.length, n, 'and does not load');
    load.click();
    await waitFor(() => g.screens.length > n, 15000, 'the second tap to load').catch((e) => t.fail(e.message));
    await g.waitScreen(SCREEN.GAME, 60000);
    t.eq(g.win.__ja2GameState.sector, SAVE.sector, 'back in the same sector');
    g.FS.unlink(p);
    t.eq(await flush(g), null, 'flush after cleanup');
    g.win.__ja2Screen = 15; g.win.__ja2Controls.update();
    t.ok(!shown(box), 'hidden off the tactical screen and the map');
    g.win.__ja2Screen = SCREEN.GAME; g.win.__ja2Controls.update();
  }, { timeout: 120000 });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'serious errors');
  });
});

// An iPad in landscape, touch, the bottom panel in the frame (no side panel): zoom
// (decisions/2026-12-20-pinch-zoom.md): the slider.
session('tablet 1180x706, touch, zoom slider', { w: 1180, h: 706, query: 'side=0&overlay=0', touch: true }, (test) => {
  // Two fingers on the battlefield, level with (cx, cy): from d0 to d1 px apart, the midpoint moving by (mx, my).
  async function twoFingers(g, cx, cy, d0, d1, mx, my) {
    const at = (k) => { const d = d0 + (d1 - d0) * k, x = cx + (mx || 0) * k, y = cy + (my || 0) * k;
      return [{ id: 21, x: x - d / 2, y }, { id: 22, x: x + d / 2, y }]; };
    g.touch('touchstart', at(0));
    for (let i = 1; i <= 10; i++) { await sleep(30); g.touch('touchmove', at(i / 10)); }
    await sleep(60);
    g.touch('touchend', at(1), at(1));
    await sleep(400);
  }
  const strip = (g) => g.doc.getElementById('ja2-side');
  const level = (g) => g.win.__ja2Zoom.level();

  test('boots to the main menu', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    t.note('framebuffer ' + g.canvas.width + 'x' + g.canvas.height);
  });

  test('load a savegame with taps, to the tactical screen', async (t) => {
    const g = t.game;
    await loadTestSave(t, g, 'tap');
    await toTactical(g);
    t.eq(level(g), 1, 'not zoomed');
    t.ok(!strip(g) || strip(g).hidden, 'no strip at 1x');
  }, { timeout: 150000 });

  // The zoom slider (controls.js): a touch at fraction f of its track (0 bottom = 1x, 1 top = the most).
  const slider = (g) => g.doc.getElementById('ja2-zoom');
  const press = async (g, f) => {
    const el = slider(g), r = el.getBoundingClientRect(), pad = 11 * g.win.__ja2Pixels.px, y = r.top + pad + (1 - f) * (r.height - 2 * pad);
    const ev = (type) => new g.win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 41, clientX: r.left + r.width / 2, clientY: y });
    el.dispatchEvent(ev('pointerdown')); await sleep(400); el.dispatchEvent(ev('pointerup'));
  };

  test('the slider zooms the battlefield; the panel stays in a strip', async (t) => {
    const g = t.game, v = g.win.__ja2View, c = g.canvas;
    if (!t.ok(v, 'the page reports the battlefield (__ja2View)')) return;
    t.ok(slider(g) && !slider(g).hidden, 'the slider is shown');
    await press(g, 1);
    t.ok(level(g) > 2.4, 'zoomed to ' + level(g).toFixed(2) + 'x with a touch at the top');
    const r = c.getBoundingClientRect();
    t.ok(r.width > v.width * 2, 'the canvas is shown larger (' + Math.round(r.width) + ' px wide)');
    t.ok(/inset/.test(c.style.clipPath), 'and cut to the battlefield (' + c.style.clipPath + ')');
    const s = strip(g);
    if (!t.ok(s && !s.hidden, 'the panel is shown in a strip')) return;
    await sleep(300);
    const sr = s.getBoundingClientRect(), img = s.getContext('2d').getImageData(0, 0, s.width, s.height);
    let lit = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i] + img.data[i + 1] + img.data[i + 2] > 60) lit++;
    t.ok(lit / (s.width * s.height) > 0.2, 'painted (' + (100 * lit / (s.width * s.height)).toFixed(1) + '% lit)');
    t.ok(Math.abs(sr.width - 640 * v.scale) < 2 && Math.abs(sr.bottom - (v.top + c.height * v.scale)) < 2, 'at its size and place (' + Math.round(sr.left) + ',' + Math.round(sr.top) + ' ' + Math.round(sr.width) + 'x' + Math.round(sr.height) + ')');
  });

  test('a tap on the strip reaches the engine (map screen button)', async (t) => {
    const g = t.game, w = g.win, s = strip(g);
    // The single-merc panel's map screen button (Interface_Panels.cc SM_MAPSCREEN_X/Y: 498 + 91, 4);
    // the strip holds the whole panel.
    const r = s.getBoundingClientRect(), u = 498 + 91 + 12, v = 4 + 12;
    const cx = r.left + (u + 0.5) * r.width / s.width, cy = r.top + (v + 0.5) * r.height / s.height;
    const mk = () => new w.Touch({ identifier: 7, target: s, clientX: cx, clientY: cy, pageX: cx, pageY: cy, screenX: cx, screenY: cy });
    s.dispatchEvent(new w.TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [mk()], targetTouches: [mk()], changedTouches: [mk()] }));
    await sleep(120);
    s.dispatchEvent(new w.TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [mk()] }));
    await g.waitScreen(SCREEN.MAP, 20000);
    t.eq(level(g), 1, 'the zoom ends on the strategic map');
    t.ok(s.hidden, 'and the strip is gone');
    await toTactical(g);
  }, { timeout: 60000 });

  test('two fingers move the zoomed view; a tap there lands on the right merc', async (t) => {
    const g = t.game, v = g.win.__ja2View, c = g.canvas;
    const st = gameState(t, g);
    if (!st) return;
    // Zoom in with + (around the middle of the battlefield) on a merc who is not selected and near the middle.
    const cxf = c.width / 2, cyf = v.bfH / 2;
    // The one closest to the middle; the zoom keeps about the middle 60 % in view.
    const dist = (x) => Math.max(Math.abs(x.pos.x - cxf) / c.width, Math.abs(x.pos.y - cyf) / v.bfH);
    const m = st.mercs.filter((x) => x.pos && !x.sel).sort((a, b) => dist(a) - dist(b))[0];
    const where = st.mercs.map((x) => x.name + (x.sel ? '*' : '') + '@' + (x.pos ? x.pos.x + ',' + x.pos.y : '-')).join(' ');
    if (!t.ok(m && dist(m) < 0.25, 'a merc near the middle who is not selected (' + where + ', middle ' + cxf + ',' + cyf + ')')) return;
    await press(g, 0.6);
    t.ok(level(g) > 1.5, 'zoomed to ' + level(g).toFixed(2) + 'x');
    // Move the view: a pan right by 60 px moves the canvas with the fingers (unless at the frame's edge).
    const before = c.getBoundingClientRect().left;
    await twoFingers(g, v.left + v.width / 2, v.top + v.height / 2, 150, 150, 60, 0);
    const moved = c.getBoundingClientRect().left - before;
    t.ok(moved > 30 || before >= -1, 'the view followed the fingers (' + moved.toFixed(0) + ' px)');
    // The merc where the page now shows him: a tap there selects him.
    const now = g.win.__ja2GameState.mercs.find((x) => x.id === m.id), q = g.toClient(now.pos.x, now.pos.y - 8);
    const vis = q.x > v.left && q.x < v.left + v.width && q.y > v.top && q.y < v.top + v.height;
    if (!t.ok(vis, m.name + ' is still in view')) return;
    const pt = { id: 31, x: q.x, y: q.y };
    g.touch('touchstart', [pt]); await sleep(90); g.touch('touchend', [pt]); await sleep(900);
    t.ok(g.win.__ja2GameState.mercs.find((x) => x.id === m.id).sel, 'a tap on the zoomed ' + m.name + ' selects him');
  });

  test('the slider goes back to 1x', async (t) => {
    const g = t.game;
    await press(g, 0.4);
    t.ok(level(g) > 1.4 && level(g) < 1.7, 'a touch at 40 % glides to ' + level(g).toFixed(2) + 'x');
    await press(g, 0);
    t.eq(level(g), 1, 'the bottom end snaps back to 1x');
    t.ok(strip(g).hidden, 'the strip is gone');
    t.eq(g.canvas.style.clipPath, 'none', 'the canvas is not cut');
  });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'serious errors');
  });
});

// An iPad in landscape, touch, the default: the battlefield fills the window and the bottom panel is
// drawn over its bottom right corner, with an arrow that moves it to the top right one
// (decisions/2026-12-29-dock-right-messages-lifted.md).
session('tablet 1180x706, touch, panel over the map', { w: 1180, h: 706, touch: true }, (test) => {
  const strip = (g) => g.doc.getElementById('ja2-side');
  const x = (g) => g.doc.getElementById('ja2-panel-x');
  const lit = (s) => {
    const img = s.getContext('2d').getImageData(0, 0, s.width, s.height);
    let n = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i] + img.data[i + 1] + img.data[i + 2] > 60) n++;
    return n / (s.width * s.height);
  };
  const click = async (g, el) => {
    el.dispatchEvent(new g.win.MouseEvent('click', { bubbles: true, cancelable: true }));
    await sleep(400);
  };

  test('boots to the main menu with the overlay resolution', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    t.note('framebuffer ' + g.canvas.width + 'x' + g.canvas.height);
    t.eq(g.canvas.width + 'x' + g.canvas.height, '1180x846', 'the window as the battlefield, and the taller panel\'s 140 rows below it');
  });

  test('load a savegame with taps, to the tactical screen', async (t) => {
    const g = t.game;
    await loadTestSave(t, g, 'tap');
    await toTactical(g);
    await sleep(1000);
    t.eq(seriousErrors(g), [], 'no serious errors');
  }, { timeout: 150000 });

  test('the battlefield fills the window; the merc\'s inventory is a strip in its bottom right corner', async (t) => {
    const g = t.game, v = g.win.__ja2View, s = strip(g);
    if (!t.ok(v, 'the page reports the battlefield (__ja2View)')) return;
    t.ok(Math.abs(v.top) < 2 && Math.abs(v.height - g.opts.h) < 2 && Math.abs(v.width - g.opts.w) < 2,
      'the battlefield fills the window (' + Math.round(v.width) + 'x' + Math.round(v.height) + ')');
    if (!t.ok(s && !s.hidden, 'the strip is shown')) return;
    const sr = s.getBoundingClientRect();
    t.ok(Math.abs(sr.bottom - g.opts.h) < 2 && Math.abs(sr.right - g.opts.w) < 2 && Math.abs(sr.width - 640 * v.scale) < 2, 'at its size, in the window\'s bottom right corner (' + Math.round(sr.left) + ',' + Math.round(sr.top) + ' ' + Math.round(sr.width) + 'x' + Math.round(sr.height) + ')');
    t.ok(lit(s) > 0.2, 'painted (' + (100 * lit(s)).toFixed(1) + '% lit)');
    t.ok(/inset/.test(g.canvas.style.clipPath), 'the canvas is cut above the panel\'s rows (' + g.canvas.style.clipPath + ')');
    const b = x(g);
    if (!t.ok(b && !b.hidden, 'the arrow is shown')) return;
    const br = b.getBoundingClientRect();
    t.ok(br.right <= sr.left && Math.abs(br.top - sr.top) < 2, 'left of the strip, level with its top');
    t.eq([gameState(t, g).panel, g.win.__ja2SidePanel.panelHeight()], ['sm', 140], 'one merc is selected: his inventory');
    const f = await g.frame();
    t.ok(frameStats(f, [0, v.bfH - 20, 300, 20]).lit > 0.5, 'the battlefield reaches the window\'s bottom edge, no black gap beside the panel');
    checkOverlaps(t, g, 'one merc, dock at the bottom');
  });

  test('a tap on the strip reaches the engine (map screen button)', async (t) => {
    const g = t.game, w = g.win, s = strip(g);
    const r = s.getBoundingClientRect(), u = 498 + 91 + 12, v = 4 + 12;      // as in the pinch zoom session
    const cx = r.left + (u + 0.5) * r.width / s.width, cy = r.top + (v + 0.5) * r.height / s.height;
    const mk = () => new w.Touch({ identifier: 7, target: s, clientX: cx, clientY: cy, pageX: cx, pageY: cy, screenX: cx, screenY: cy });
    s.dispatchEvent(new w.TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [mk()], targetTouches: [mk()], changedTouches: [mk()] }));
    await sleep(120);
    s.dispatchEvent(new w.TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [mk()] }));
    await g.waitScreen(SCREEN.MAP, 20000);
    t.ok(s.hidden && x(g).hidden, 'the strip and the arrow are gone on the strategic map');
    await sleep(700);
    checkOverlaps(t, g, 'the strategic map');
    await toTactical(g);
    await sleep(600);
    t.ok(!s.hidden && !x(g).hidden, 'and back on the tactical screen');
  }, { timeout: 60000 });

  test('the arrow moves the panel and the buttons to the top right corner and back', async (t) => {
    const g = t.game, s = strip(g), b = x(g), bar = g.doc.getElementById('ja2-bar'), v = g.win.__ja2View, h = v.height;
    await click(g, b);
    let sr = s.getBoundingClientRect(), br = bar.getBoundingClientRect();
    t.ok(!s.hidden && Math.abs(sr.right - g.opts.w) < 2, 'the strip is at the right edge (' + Math.round(sr.left) + ',' + Math.round(sr.top) + ')');
    // This save is a battle: the engine's bar with whose turn it is takes the top 20 rows.
    t.ok(gameState(t, g).battle && Math.abs(sr.top - v.top - 20 * v.scale) < 1, 'in combat right below the engine\'s bar (' + sr.top + ')');
    const real = g.win.__ja2GameState, tell = (st) => { g.win.__ja2State(JSON.stringify(st)); return s.getBoundingClientRect().top - v.top; };
    t.eq([tell({ ...real, battle: false }), Math.round(tell(real) / v.scale)], [0, 20], 'flush with the edge when the combat ends, below the bar again when one starts');
    t.ok(br.top >= sr.bottom && br.top < sr.bottom + 20, 'the buttons right below it');
    t.eq(g.win.localStorage.getItem('ja2_dock'), 'top', 'remembered');
    t.eq(g.win.__ja2View.height, h, 'the battlefield keeps its size');
    checkOverlaps(t, g, 'dock at the top');
    await sleep(500);
    await click(g, b);
    sr = s.getBoundingClientRect(); br = bar.getBoundingClientRect();
    t.ok(Math.abs(sr.bottom - g.opts.h) < 2 && br.bottom <= sr.top, 'back at the bottom, the buttons above the strip');
    t.eq(g.win.localStorage.getItem('ja2_dock'), null, 'forgotten again');
    t.ok(lit(s) > 0.2, 'painted (' + (100 * lit(s)).toFixed(1) + '% lit)');
  });

  test('a tap on the battlefield next to the panel reaches the map, not the strip', async (t) => {
    const g = t.game, v = g.win.__ja2View, sr = strip(g).getBoundingClientRect();
    const sel = (st) => st.mercs.filter((m) => m.sel).map((m) => m.id).join();
    const st = gameState(t, g);
    if (!st) return;
    const free = (q) => { const c = g.toClient(q.pos.x, q.pos.y - 8); return g.doc.elementFromPoint(c.x, c.y) === g.canvas; };
    const m = st.mercs.find((q) => q.pos && !q.sel && q.pos.y > 60 && q.pos.y < v.bfH - 140 && q.pos.x > 40 && q.pos.x < g.canvas.width - 60 && free(q));
    if (!t.ok(m, 'a merc on screen who is not selected, above the panel')) return;
    const p = g.toClient(m.pos.x, m.pos.y - 8), pt = { id: 11, x: p.x, y: p.y };
    t.ok(p.y < sr.top, 'he is above the strip');
    g.touch('touchstart', [pt]); await sleep(90); g.touch('touchend', [pt]); await sleep(900);
    t.ok(g.win.__ja2GameState.mercs.find((q) => q.id === m.id).sel, 'a tap selects ' + m.name);
    t.eq(g.win.__ja2GameState.panel, 'sm', 'and shows this merc\'s inventory');
  });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'serious errors');
  });
});

// The rubber band's group and the engine's messages, on the iPad, the iPhone and a long, low phone (Android,
// 20:9), whose panel fills the column up to the guide's book, and an iPad on end with a big scale, whose panel
// is as wide as the window. All with the controls in the size a new player gets. The save: F12, real time, Mud66,
// Cliff and Hamous on foot (TRUCK_SAVE below).
[['tablet 1194x834', { w: 1194, h: 834, touch: true, dpr: 2, sizes: 'default' }], ['phone 734x393', { w: 734, h: 393, touch: true, dpr: 3, sizes: 'default' }],
 ['phone 915x412', { w: 915, h: 412, touch: true, dpr: 3, sizes: 'default' }],
 ['tablet 834x1194, scale 1.5', { w: 834, h: 1194, touch: true, dpr: 2, query: 'scale=1.5&controls=1.5' }]].forEach(([device, opts]) => {
  session(device + ', touch, several mercs and messages', opts, (test) => {
    const state = (g) => g.win.__ja2GameState, names = (g, k) => state(g).mercs.filter((m) => m[k]).map((m) => m.name);
    const $ = (g, sel) => g.doc.querySelector(sel);
    // A tap on one of the page's buttons, only if it is really on top at that spot.
    async function tapButton(t, g, sel, after) {
      const e = $(g, sel), r = e.getBoundingClientRect(), at = g.doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (t.ok(at && (at === e || e.contains(at)), sel + ' is on top where a finger lands')) e.click();
      await sleep(after || 900);
    }

    // "x Item marks" is up while the guide marks items; three badges are the most the book had so far.
    async function withMarks(t, g, check) {
      const badges = $(g, '#ja2-guide-btn .badges'), was = badges.innerHTML;
      g.win.Module._ja2_mark_items(1);
      await waitFor(() => shown($(g, '#ja2-marks-off')), 5000, 'the button that turns the marks off');
      badges.innerHTML = '<i>12</i><i>9</i><i>3</i>';
      check();
      badges.innerHTML = was;
      $(g, '#ja2-marks-off').click();
      await waitFor(() => state(g).itemMarks === null, 5000, 'the marks to go');
    }

    test('loads the save; one merc: the inventory is up', async (t) => {
      const g = t.game;
      await g.waitScreen(SCREEN.MAINMENU, 60000);
      await loadTestSave(t, g, 'tap', TRUCK_SAVE);
      await waitFor(() => state(g) && state(g).panel === 'sm', 10000, 'the inventory panel');
      t.eq(names(g, 'sel').length, 1, 'one merc selected');
      t.ok(!shown($(g, '#ja2-avatars')), 'no avatars');
      checkOverlaps(t, g, 'one merc');
      const rows = {}, bar = Array.from(g.doc.querySelectorAll('#ja2-bar button')).filter(shown).map((b) => b.getBoundingClientRect());
      bar.forEach((r) => (rows[Math.round(r.top)] = rows[Math.round(r.top)] || []).push(r));
      const lines = Object.keys(rows).map(Number).sort((a, b) => a - b), side = $(g, '#ja2-side').getBoundingClientRect();
      t.ok(lines.every((y) => rows[y].sort((a, b) => a.left - b.left).every((r, i, all) => !i || Math.abs(r.left - all[i - 1].right) < 0.6)), 'the buttons touch, without gaps');
      // decisions/2026-12-30-pixel-look.md: 27 px like the game's bigger buttons, at the size it is shown, but never less than 27 CSS px.
      const px = g.win.__ja2Pixels, key = px.key, scale = g.win.controlsSize.at(g.win.__ja2View.scale);
      t.ok(lines.every((y, i) => !i || Math.abs(y - lines[i - 1] - key) < 1.1), 'and so do the rows (' + lines.length + ')');
      t.ok(bar.every((r) => Math.abs(r.width - key) < 0.6 && Math.abs(r.height - key) < 0.6), 'all are ' + key + ' px');
      t.ok(key >= 27 && key <= Math.max(27, 27 * scale) + 0.1, 'as big as the game\'s own buttons, at a scale of ' + scale.toFixed(2));
      const pictures = Array.from(g.doc.querySelectorAll('#ja2-bar button')).filter((b) => shown(b) && b.dataset.act !== 'esc');
      t.ok(pictures.every((b) => b.querySelector('svg.px-icon') && b.dataset.name && b.querySelector('.px-name').textContent), 'each has a picture and a name');
      await waitFor(() => ['ja2 small', 'ja2 text'].every((f) => Array.from(g.doc.fonts).some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')), 5000, 'the game\'s letters as fonts').catch((e) => t.fail(e.message));
      const ctx = g.doc.createElement('canvas').getContext('2d'), wide = (font) => { ctx.font = font; return ctx.measureText('Sneak: on or off').width; };
      t.ok(Number.isInteger(wide('12px "ja2 small"')) && wide('12px "ja2 small"') !== wide('12px system-ui'), 'their letters are whole pixels wide (' + wide('12px "ja2 small"') + ')');
      if (g.win.__ja2View.dock && g.win.__ja2View.dock.strip.width >= 616) {
        const left = rows[lines[0]][0].left, right = Math.max(...bar.map((r) => r.right));
        t.ok(lines.length === 1 && Math.abs(right - side.right) < 1 && left > side.left, 'one row at the panel\'s right end');
      }
      if (g.win.__ja2SidePanel.active()) {
        // The body, the middle piece of the column: 175 px of the panel and its left edge (3 px) mirrored at the right.
        // The pockets below it: 247 px of the panel, as wide as the column.
        const col = $(g, '#ja2-side'), W = 178, x0 = (col.width - W) >> 1, y0 = col.height - 280;
        const d = col.getContext('2d').getImageData(x0, y0, W, 140).data, at = (x, y) => Array.from(d.slice((y * W + x) * 4, (y * W + x) * 4 + 3));
        const ys = Array.from({ length: 140 }, (_, y) => y), sum = (p) => p[0] + p[1] + p[2];
        t.ok(ys.every((y) => [0, 1, 2].every((x) => at(x, y).join() === at(W - 1 - x, y).join())), 'the body\'s piece ends at the right as it does at the left');
        const pd = col.getContext('2d').getImageData(0, y0 + 140, 8, 140).data, pocket = (x, y) => Array.from(pd.slice((y * 8 + x) * 4, (y * 8 + x) * 4 + 3));
        t.ok(ys.slice(121, 130).every((y) => [170, 171, 172, 173, 174].every((x) => sum(at(x, y)) < 250) && sum(pocket(0, y)) < 250) && col.width === 247, 'no label lies across the cut');
      }
      await withMarks(t, g, () => checkOverlaps(t, g, 'one merc, item marks on'));
      // No pause: the game stutters now, and the band of the next test must start where the finger landed all the same.
    }, { timeout: 150000 });

    test('a rubber band shows the group as avatars; a tap on one gives this merc the lead', async (t) => {
      const g = t.game;
      for (let i = 0; i < 3 && state(g).mercs.some((m) => !m.pos); i++) await tapButton(t, g, '#ja2-keys [data-key="space"]', 1500);
      const p = state(g).mercs.map((m) => m.pos);
      if (!t.ok(p.every(Boolean), 'all three are in view')) return;
      const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
      // From the right, because the truck is on the left and a drag that begins on it draws no band; and down first,
      // then left: a quick one across the selected merc opens the choice of his stance instead (Real_Time_Input.cc).
      const a = g.toClient(Math.max(...xs) + 60, Math.max(16, Math.min(...ys) - 70)), b = g.toClient(Math.min(...xs) - 60, Math.max(...ys) + 25);
      const at = (f) => [{ id: 71, x: a.x + (b.x - a.x) * Math.max(0, 2 * f - 1), y: a.y + (b.y - a.y) * Math.min(1, 2 * f) }];
      g.touch('touchstart', at(0)); await sleep(100);
      for (let i = 1; i <= 8; i++) { g.touch('touchmove', at(i / 8)); await sleep(50); }
      await sleep(300);
      g.touch('touchend', at(1));
      await sleep(1000);
      t.eq(names(g, 'multi').sort(), ['Cliff', 'Hamous', 'Mud66'], 'three selected');
      const chips = Array.from($(g, '#ja2-avatars').children);
      t.eq(chips.map((c) => c.title), names(g, 'multi'), 'a chip for each');
      chips.forEach((c) => {
        const img = c.querySelector('canvas');
        if (!t.ok(img, c.title + ' has a portrait')) return;
        const f = { w: img.width, h: img.height, data: img.getContext('2d').getImageData(0, 0, img.width, img.height).data };
        t.ok(frameStats(f).mean > 30, 'not a dark one (' + frameStats(f).mean.toFixed(0) + ')');
      });
      const cr = chips.map((c) => c.getBoundingClientRect()), br = $(g, '#ja2-bar').getBoundingClientRect(), zr = $(g, '#ja2-zoom').getBoundingClientRect();
      t.ok(cr.every((r, i) => Math.abs(r.top - cr[0].top) < 0.6 && (!i || Math.abs(r.left - cr[i - 1].right) < 0.6)), 'side by side without gaps, nobody raised');
      t.ok(chips.filter((c) => c.classList.contains('on')).length === 1, 'the leader in gold');
      t.ok(Math.abs(cr[0].bottom - br.top) < 0.6 && Math.abs(cr[2].right - br.right) < 0.6, 'right on the button bar');
      t.ok(Math.abs(zr.bottom - cr[2].top) < 0.6 && Math.abs(zr.right - br.right) < 0.6 && Math.abs(zr.width - g.win.__ja2Pixels.key) < 0.6, 'the zoom slider right on them, as wide as a button');
      t.eq(state(g).panel, 'sm', 'the leader\'s inventory stays up');
      checkOverlaps(t, g, 'three mercs');
      if (shown($(g, '#ja2-panel-x'))) {
        await tapButton(t, g, '#ja2-panel-x', 600);
        const top = $(g, '#ja2-side').getBoundingClientRect(), book = $(g, '#ja2-guide-btn').getBoundingClientRect();
        t.ok(g.win.__ja2View.dock.top && Math.abs(top.top - g.win.__ja2View.top) < 1, 'the arrow moves the dock to the top, flush with the edge (' + top.top + ')');
        t.ok(book.right <= top.left || book.top >= top.bottom, 'the guide\'s book is beside the panel or below it (' + [book.left, book.top].map(Math.round) + ')');
        checkOverlaps(t, g, 'three mercs, dock at the top');
        await withMarks(t, g, () => checkOverlaps(t, g, 'dock at the top, item marks on'));
        await tapButton(t, g, '#ja2-panel-x', 600);
      }
      const other = state(g).mercs.find((m) => m.multi && !m.sel);
      await tapButton(t, g, '#ja2-avatars [data-id="' + other.id + '"]', 1200);
      t.eq([names(g, 'sel'), names(g, 'multi').length], [[other.name], 3], 'a tap on ' + other.name + ' gives the lead, the group stays');
      await tapButton(t, g, '#ja2-keys [data-act="solo"]', 1000);
      t.eq([names(g, 'sel'), names(g, 'multi').length < 2], [[other.name], true], 'Solo keeps only the leader');
      t.ok(!shown($(g, '#ja2-avatars')), 'the avatars are gone');
    }, { timeout: 60000 });

    test('a muted merc is named, and speaks again after a tap', async (t) => {
      const g = t.game, d = g.doc, M = g.win.Module, sel = () => g.win.__ja2GameState.mercs.find((m) => m.sel), box = d.getElementById('ja2-muted');
      t.ok(!shown(box), 'nobody is muted');
      t.eq(M._ja2_mute(sel().id, 1), 1, 'muted, as with the button beside the portrait');
      await waitFor(() => shown(box), 3000, 'the notice');
      t.ok(box.textContent.indexOf(sel().name) === 0 && sel().mute, 'it names ' + sel().name);
      await sleep(1100);                                     // the slider makes room; the switches at the right follow within a second
      checkOverlaps(t, g, 'with the notice');
      box.click();
      await waitFor(() => !shown(box) && !sel().mute, 3000, 'him to speak again');
    });

    test('the team panel: the page shows it whole, and the inventory again after it', async (t) => {
      const g = t.game, sp = g.win.__ja2SidePanel;
      t.eq([state(g).panel, sp.panelHeight()], ['sm', 140], 'the inventory is up');
      g.win.Module._ja2_panel(0);                          // as a right click on the portrait
      await waitFor(() => state(g).panel === 'team' && sp.panelHeight() === 120, 5000, 'the page to show the team panel');
      await sleep(300);
      checkOverlaps(t, g, 'the team panel');
      g.win.Module._ja2_panel(1);
      await waitFor(() => state(g).panel === 'sm' && sp.panelHeight() === 140, 5000, 'the inventory');
    });

    test('the engine\'s messages stay readable: above the buttons and the panel, and while zoomed in', async (t) => {
      const g = t.game, v = g.win.__ja2View;
      const top = (sel) => { const e = $(g, sel); return shown(e) ? e.getBoundingClientRect() : null; };
      // Columns 2..160 of the frame, by row: the pixels of the messages' yellow.
      const yellow = (f, y0, y1) => { let n = 0; for (let y = Math.max(0, y0); y < y1; y++) for (let q = 2; q < 160; q++) { const i = (y * f.w + q) * 4; if (f.data[i] > 200 && f.data[i + 1] > 150 && f.data[i + 2] < 110) n++; } return n; };
      const covered = Math.min(...[top('#ja2-tools'), top('#ja2-side')].filter((r) => r && r.left < v.left + 322 * v.scale).map((r) => r.top), v.top + v.height);
      const row = Math.round((covered - v.top) / v.scale);
      const before = await g.frame();
      await tapButton(t, g, '#ja2-stance [data-key="z"]', 900);
      t.ok(state(g).messages.length >= 1, 'a message: ' + JSON.stringify(state(g).messages));
      const f = await g.frame();
      t.ok(yellow(f, row - 60, row) - yellow(before, row - 60, row) > 60, 'its text is right above what covers the corner (row ' + row + ')');
      t.ok(yellow(f, row, f.h - 140) - yellow(before, row, f.h - 140) < 10, 'and none of it below');
      const box = $(g, '#ja2-msgs');
      t.ok(!shown(box), 'the page writes nothing itself at 1x');
      g.win.__ja2Zoom.by(2, v.left + v.width / 2, v.top + v.height / 3);
      await sleep(400);
      t.ok(shown(box) && box.textContent.indexOf(state(g).messages[0]) >= 0, 'zoomed in, the page writes them (' + box.textContent + ')');
      checkOverlaps(t, g, 'zoomed in, with messages');
      g.win.__ja2Zoom.reset();
      await sleep(300);
      t.ok(!shown(box), 'gone at 1x');
      await tapButton(t, g, '#ja2-stance [data-key="z"]', 300);
    }, { timeout: 60000 });

    test('the strategic map: the buttons are beside the map, not over it', async (t) => {
      const g = t.game;
      await g.press('m', 'KeyM', 77);
      await g.waitScreen(SCREEN.MAP, 20000);
      await sleep(1000);
      checkOverlaps(t, g, 'the strategic map');
      await toTactical(g);
    }, { timeout: 60000 });

    test('no serious errors in the session', async (t) => {
      t.eq(seriousErrors(t.game), [], 'serious errors');
    });
  });
});

session('play button', { w: 800, h: 600, autoplay: false }, (test) => {
  test('the loading screen waits for a tap on Play, which starts the game', async (t) => {
    const g = t.game, btn = g.doc.getElementById('ld-play'), st = g.doc.getElementById('status');
    t.ok(!btn.hidden, 'the Play button is shown once the game is ready');
    t.ok(!st.classList.contains('hide'), 'the loading screen stays up');
    t.eq(g.doc.getElementById('ld-status').textContent, 'Ready', 'the status line says Ready');
    // The engine may upload a frame while it starts up; after that nothing until the pump runs.
    const before = g.frameCount;
    await sleep(1500);
    t.eq(g.frameCount, before, 'the game draws nothing more before the tap (the pump has not started)');
    // A scripted click carries no user activation, so Chrome keeps the audio suspended; check that
    // the tap asks for it (resumeAudio), as a real tap on the iPad does.
    const ctxs = [g.win.Module.SDL2 && g.win.Module.SDL2.audioContext, g.win.__ja2AudioCtx].filter(Boolean);
    let resumed = 0;
    ctxs.forEach((c) => { const r = c.resume.bind(c); c.resume = () => { resumed++; return r(); }; });
    btn.click();
    await waitFor(() => g.frameCount > before, 20000, 'the first frame after the tap');
    t.ok(btn.hidden, 'the button is gone after the tap');
    t.ok(st.classList.contains('hide'), 'the loading screen fades out');
    t.ok(!ctxs.length || resumed > 0 || ctxs.every((c) => c.state === 'running'),
      'the tap resumes the audio (' + ctxs.map((c) => c.state).join(', ') + ', resume called ' + resumed + '×)');
  });
});

session('quit and restart', { w: 800, h: 600 }, (test) => {
  test('Quit on the main menu shows "Game ended"; Play again reloads back to the main menu', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    try { g.win.localStorage.removeItem('ja2_last_exit'); } catch (e) {}
    // The engine exits (ExitStatus out of the pump / onExit); page/engine.js flushes the saves and shows the
    // closing screen. It does not reload by itself.
    await g.click(...menuButton(g, MENU.QUIT));
    const btn = g.doc.getElementById('ld-play');
    await waitFor(() => !btn.hidden, 20000, 'the Play again button');
    t.eq(btn.textContent, 'Play again', 'the button says Play again');
    t.eq(g.doc.getElementById('ld-status').textContent, 'Game ended', 'the status line says Game ended');
    t.ok(!g.doc.getElementById('status').classList.contains('hide'), 'the closing screen is up');
    await sleep(6000);
    t.ok(g.alive(), 'the page did not reload by itself');
    t.expectReload();
    btn.click();
    await waitFor(() => !g.alive(), 20000, 'the page to reload');
    await g.recover();
    // The reloaded page reads why the last session ended (ja2_last_exit) into its version line.
    const ver = g.doc.getElementById('ld-ver').textContent;
    t.ok(/Last session: game exited \((quit|exit)\)/.test(ver), 'the version line says the game exited (' + ver.slice(0, 80) + ')');
    t.ok(!/CRASHED/.test(ver), 'not taken for a crash');
    t.ok(!g.doc.body.innerText.includes('Game exited'), 'no restart loop message');
    t.eq(seriousErrors(g), [], 'no serious errors after the restart');
  }, { timeout: 240000 });

  // "Try again" on the loading screen, or a tap there, loads the page once more before the game runs
  // (askOlder in page/data-package.js, the message for missing files in index.html).
  test('Restart loads the quick save, also when the page is loaded again on the way', async (t) => {
    const g = t.game, KEY = 'ja2_resume';
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    g.FS.writeFile(SAVES + '/QuickSave.sav', g.FS.readFile(SAVES + '/' + TOOLS_SAVE.file));
    t.expectReload();
    g.win.__ja2Restart('test');
    await waitFor(() => !g.alive() && typeof g.win.resumeQuickSave === 'function', 20000, 'the page to load again');
    t.ok(!g.win.__ja2Booted, 'the game does not run yet');
    g.win.__firstLoad = true;
    g.win.location.reload();
    await waitFor(() => !g.win.__firstLoad && typeof g.win.resumeQuickSave === 'function', 20000, 'the page to load a second time');
    g.instrument();
    await waitFor(() => g.win.__ja2Booted, 60000, 'the game to start');
    await waitFor(() => g.screen() === SCREEN.GAME && g.win.__ja2GameState && g.win.__ja2GameState.sector, 20000, 'the quick save to load by itself');
    t.eq(g.win.__ja2GameState.sector, TOOLS_SAVE.sector, 'the sector of the quick save');
    t.eq(g.win.sessionStorage.getItem(KEY), null, 'done once: the next start is a normal one');
    t.eq(seriousErrors(g), [], 'no serious errors');
  }, { timeout: 120000 });
});

// decisions/2026-12-31-hidden-places-by-the-savegame.md: a new game has found none of the hidden places. The save
// screen used to write them all as found, and after it a quick load did nothing.
session('new game', { w: 800, h: 600 }, (test) => {
  const world = (g) => {
    if (!g.win.Module._ja2_world_report()) throw new Error('no world report on screen ' + g.screen());
    return JSON.parse(g.win.__ja2World);
  };
  const secrets = (g) => world(g).secrets.map((s) => s.sector + (s.found ? ' found' : ''));
  // What the guide says about Tixa's sector.
  async function tixa(g) {
    g.doc.getElementById('ja2-guide-btn').click();
    const box = await waitFor(() => { const b = g.doc.getElementById('ja2-guide'); return b && b.querySelector('.entry') && b; }, 5000, 'the guide overlay');
    box.querySelector('[data-s="J9"]').dispatchEvent(new g.win.MouseEvent('click', { bubbles: true }));
    const title = box.querySelector('.entry h2').textContent;
    g.win.__ja2Guide.close();
    return title;
  }
  async function quickLoad(t, g, data, screen, what) {
    g.FS.writeFile(SAVES + '/QuickSave.sav', data);
    const n = g.screens.length;
    t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of ' + what);
    await waitFor(() => g.screens.length > n, 10000, 'the quick load of ' + what + ' to start');
    await g.waitScreen(screen, 60000);
    await sleep(700);
  }

  test('the hidden places stay hidden, also after a save on the save screen', async (t) => {
    const g = t.game, before = g.saves(), none = ['J9', 'K4', 'D2', 'D15', 'I8', 'N4'];
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    const start = g.FS.readFile(SAVES + '/' + SAVE.file);
    await g.click(...menuButton(g, MENU.NEW));
    await waitFor(() => g.screen() !== SCREEN.MAINMENU, 10000, 'the settings of a new game');
    await sleep(1200);
    await g.press('Enter', 'Enter', 13);
    for (let i = 0; i < 20 && g.screen() !== SCREEN.MAP; i++) { await sleep(1200); if (g.screen() !== SCREEN.MAP) await g.press('Escape', 'Escape', 27); }   // the intro, the laptop
    await g.waitScreen(SCREEN.MAP);
    t.eq(secrets(g), none, 'a new game has found none of them');
    t.eq(await tixa(g), 'Sector J9', 'the guide does not give Tixa away');

    await g.press('o', 'KeyO', 79);
    await g.waitScreen(SCREEN.OPTIONS);
    await g.press('s', 'KeyS', 83);
    await g.waitScreen(SCREEN.SAVE_LOAD);
    await g.click(...g.std(17 + 200, 49 + 15));               // the first line: a new savegame
    await sleep(300);
    await g.press('Enter', 'Enter', 13);
    await g.waitScreen(SCREEN.MAP);
    const file = g.saves().filter((n) => /\.sav$/i.test(n) && before.indexOf(n) < 0)[0];
    t.ok(file, 'saved on the save screen: ' + file);
    const mine = g.FS.readFile(SAVES + '/' + file);
    t.eq(secrets(g), none, 'the running game knows as little as before');

    // The start save is from before the correction, saved on the save screen on day 1.
    await quickLoad(t, g, start, SAVE.screen, 'another game, right after the save screen');
    t.ok(world(g).people.some((p) => p.team), 'it is that game: it has a team');
    t.eq(secrets(g), none.map((s) => s + ' found'), 'which has found all of them');
    t.eq(await tixa(g), 'Tixa', 'the guide shows Tixa');

    await quickLoad(t, g, mine, SCREEN.MAP, 'the new game');
    t.eq(secrets(g), none, 'none of them again');
    t.eq(await tixa(g), 'Sector J9', 'nor in the guide, in the same browser');
    [file, 'QuickSave.sav'].forEach((n) => g.FS.unlink(SAVES + '/' + n));
    t.eq(await flush(g), null, 'flush after cleanup');
    t.eq(seriousErrors(g), [], 'no serious errors');
  }, { timeout: 180000 });
});

// Tools in hand (decisions/2026-12-20-long-press-on-the-battlefield.md, 2026-12-22-movement-menu-action-keeps-action-mode.md).
// The save: the player's quick save of 2026-12-22, frozen in tests/saves/ (not in git): day 1, Drassen
// airport (B13) in real time, Mud66 selected with wire cutters in hand, standing at the airport fence.
// It was saved on the tactical screen and loads there.
const TOOLS_SAVE = { file: '2026-12-22t12-52-08z-wire-cutters.sav', sector: 'B13', screen: SCREEN.GAME };

session('tablet 1180x706, touch, wire cutters', { w: 1180, h: 706, query: 'side=0&overlay=0', touch: true }, (test) => {
  const UI = { MOVE: 2, ACTION: 3, MENU: 4, CONFIRM_MOVE: 5, CONFIRM_ACTION: 7 };
  const state = (g) => g.win.__ja2GameState;
  const mud = (g) => state(g).mercs.find((m) => m.name === 'Mud66');
  // Through controls.js, at framebuffer px: a tap, and a press held past its 0.2 s.
  async function tapAt(g, x, y, after) {
    const p = g.toClient(x, y), pt = { id: 51, x: p.x, y: p.y };
    g.touch('touchstart', [pt]); await sleep(90); g.touch('touchend', [pt]);
    await sleep(after === undefined ? 900 : after);
  }
  async function longPressAt(g, x, y) {
    const p = g.toClient(x, y), pt = { id: 52, x: p.x, y: p.y };
    g.touch('touchstart', [pt]); await sleep(450); g.touch('touchend', [pt]);
    await sleep(1200);
  }
  async function escape(g) { await g.press('Escape', 'Escape', 27); await sleep(400); }
  // The tiles around Mud66's (pos is the centre of her tile; tiles are 40×20 px): the fence runs along
  // her south-east side.
  const AROUND = [[20, 10], [40, 0], [0, 20], [60, -10], [-20, 30], [20, -10], [-20, 10], [40, 20], [0, -20]];
  // A long press that used the wire cutters leaves no target (CA_MERC_SHOOT, then move mode); one that
  // found nothing to cut is a plain tap, with a move target.
  const used = (st) => st.touchTarget === null && st.uiMode === UI.MOVE;
  let fence = null;                              // the spot that had a fence, framebuffer px

  test('boots and loads the save with the wire cutters, on the tactical screen', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    await loadTestSave(t, g, 'tap', TOOLS_SAVE);
    const st = gameState(t, g);
    if (!st) return;
    t.eq([st.sector, st.battle], [TOOLS_SAVE.sector, false], 'B13, real time');
    t.ok(mud(g) && mud(g).sel, 'Mud66 is selected');
    // For the menu test: quick load brings the fence back.
    g.FS.writeFile(SAVES + '/QuickSave.sav', g.FS.readFile(SAVES + '/' + TOOLS_SAVE.file));
  }, { timeout: 150000 });

  test('long press with the wire cutters: on open ground a plain tap, on the fence she cuts it', async (t) => {
    const g = t.game, m = mud(g);
    if (!t.ok(m && m.sel, 'Mud66 selected')) return;
    await longPressAt(g, m.pos.x - 160, m.pos.y - 60);
    t.eq(state(g).touchTarget, 'move', 'open ground: a plain tap (move target)');
    await escape(g);
    for (const [dx, dy] of AROUND) {
      await longPressAt(g, m.pos.x + dx, m.pos.y + dy);
      if (used(state(g))) { fence = [m.pos.x + dx, m.pos.y + dy]; break; }
      await escape(g);
    }
    if (!t.ok(fence, 'a long press beside her used the wire cutters (tried ' + JSON.stringify(AROUND) + ')')) return;
    t.note('fence at ' + (fence[0] - m.pos.x) + ',' + (fence[1] - m.pos.y) + ' from her tile');
    await sleep(5000);                           // she walks there and cuts
    await longPressAt(g, ...fence);
    t.eq(state(g).touchTarget, 'move', 'a second long press there finds no fence to cut: it is cut');
    await escape(g);
  }, { timeout: 90000 });

  test('the movement menu\'s action button keeps action mode; two quick taps on the fence cut it', async (t) => {
    const g = t.game;
    if (!t.ok(fence, 'the fence was found by the test before')) return;
    t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load (the save again, fence whole)');
    await g.waitScreen(SCREEN.GAME, 60000);
    await sleep(1500);
    const m = mud(g);
    if (!t.ok(m && m.sel, 'Mud66 selected')) return;
    const px = m.pos.x, py = m.pos.y - 10;
    await longPressAt(g, px, py);
    if (!t.eq(state(g).uiMode, UI.MENU, 'the movement menu is open')) return;
    // Interface.cc PopupMovementMenu: anchored 18 px up and left of the pointer, the action button at
    // (0, 20) in it, 20 px buttons.
    await tapAt(g, px - 18 + 10, py - 18 + 30, 600);
    t.eq(state(g).uiMode, UI.ACTION, 'action mode after the action button');
    await sleep(800);
    t.eq(state(g).uiMode, UI.ACTION, 'and it stays (it fell back to move mode in the next frame)');
    await tapAt(g, ...fence, 300);              // within the double tap's 600 ms: still the engine's second tap
    t.eq(state(g).touchTarget, 'action', 'the first tap set an action target');
    await tapAt(g, ...fence, 5000);
    t.ok(used(state(g)), 'the second tap used the wire cutters (move mode, no target)');
    await longPressAt(g, ...fence);
    t.eq(state(g).touchTarget, 'move', 'a long press there finds no fence to cut: it is cut');
    await escape(g);
  }, { timeout: 120000 });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'no serious errors');
  });
});

// Everything a mouse can do, with a finger (decisions/2026-12-29-right-click-and-original-controls.md): the hand
// with a long press, getting into a vehicle, the right click, and Stracciatella's own touch controls.
// The saves (tests/saves/, not in git) are the player's of 2026-12-22, both in real time on the tactical screen:
// Drassen (C13) with Hitman beside the bar, whose door is unlocked, and F12 with Mud66, Cliff and Hamous on foot
// beside the ice cream truck, Mud66 selected.
const DOOR_SAVE = { file: 'c13-bar-door.sav', sector: 'C13', screen: SCREEN.GAME };
const TRUCK_SAVE = { file: 'f12-ice-cream-truck.sav', sector: 'F12', screen: SCREEN.GAME };

session('tablet 1180x706, touch, doors, vehicle, right click', { w: 1180, h: 706, query: 'side=0&overlay=0', touch: true }, (test) => {
  const UI = { MOVE: 2, ACTION: 3, MENU: 4, CONFIRM_MOVE: 5, DOOR_MENU: 15 };
  const state = (g) => g.win.__ja2GameState;
  const merc = (g, name) => state(g).mercs.find((m) => m.name === name);
  const at = (g, id, x, y) => { const p = g.toClient(x, y); return { id, x: p.x, y: p.y }; };
  async function press(g, x, y, ms, after) {
    const pt = at(g, 61, x, y);
    g.touch('touchstart', [pt]); await sleep(ms); g.touch('touchend', [pt]);
    await sleep(after);
  }
  async function twoFingerTap(g, x, y) {
    const a = at(g, 62, x - 40, y), b = at(g, 63, x + 40, y);
    g.touch('touchstart', [a]); await sleep(20); g.touch('touchstart', [a, b], [b]);
    await sleep(80);
    g.touch('touchend', [a, b], [b]); g.touch('touchend', [a], [a]);
    await sleep(150);
  }
  const rightOn = (g) => g.doc.querySelector('#ja2-mouse [data-act="right"]').classList.contains('on');
  // The button is let go a frame of the engine after the lift, and taps are left clicks again from there on. When the
  // computer is busy that frame can take longer than the pause, and each later step would then be one behind.
  async function rightTap(g, x, y, ms, after) {
    await twoFingerTap(g, x, y);
    await press(g, x, y, ms || 80, 0);
    await waitFor(() => !rightOn(g), 5000, 'the end of the right click');
    await sleep(after || 700);
  }
  async function quickLoad(t, g, save) {
    g.FS.writeFile(SAVES + '/QuickSave.sav', g.FS.readFile(SAVES + '/' + save.file));
    g.win.__ja2GameState = null;
    t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of ' + save.file);
    await waitFor(() => state(g) && state(g).screen === SCREEN.GAME && state(g).sector === save.sector, 60000, save.sector);
    await sleep(1500);
  }
  let door = null, files = {};

  test('boots and loads the save beside the bar', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    files.truck = g.FS.readFile(SAVES + '/' + TRUCK_SAVE.file);   // loadTestSave leaves only its own
    files.door = g.FS.readFile(SAVES + '/' + DOOR_SAVE.file);
    await loadTestSave(t, g, 'tap', DOOR_SAVE);
    const st = gameState(t, g);
    if (!st) return;
    t.eq([st.sector, st.battle], [DOOR_SAVE.sector, false], 'C13, real time');
    const cliff = merc(g, 'Cliff');
    if (t.ok(cliff && cliff.pos, 'Cliff is on the screen, in the house')) door = [cliff.pos.x + 688, cliff.pos.y + 261];
    await g.press('F3', 'F3', 114);
    await sleep(700);
    t.ok(merc(g, 'Hitman').sel, 'Hitman selected');
  }, { timeout: 150000 });

  // The game shows no state for a door; its picture does: the tile's pixels change with each press and come back
  // with every second one. No menu, though the engine opens one with a mouse for a door that stands open.
  test('a long press on a door opens it, the next one closes it, without a menu', async (t) => {
    const g = t.game;
    if (!t.ok(door, 'the door was found')) return;
    const shot = async () => { await sleep(2500); return g.frame(); };
    const rect = [door[0] - 14, door[1] - 26, 24, 30];
    await press(g, door[0], door[1], 450, 8000);          // he walks there first
    t.eq([state(g).uiMode, state(g).lock], [UI.MOVE, null], 'no menu and no lock after opening it');
    const open = await shot();
    await press(g, door[0], door[1], 450, 500);
    const closed = await shot();
    t.eq([state(g).uiMode, state(g).lock], [UI.MOVE, null], 'none after closing it');
    await press(g, door[0], door[1], 450, 500);
    const open2 = await shot();
    const d1 = frameDiff(open, closed, rect, 24).ratio, d2 = frameDiff(open, open2, rect, 24).ratio;
    t.ok(d1 > 0.1, 'open and closed look different (' + (d1 * 100).toFixed(0) + ' %)');
    t.ok(d2 < d1 / 2, 'the third press opened it again (' + (d2 * 100).toFixed(0) + ' %)');
  }, { timeout: 60000 });

  test('right click: the action mode and back; held on the ground the movement menu; Esc closes it', async (t) => {
    const g = t.game, x = 420, y = 330;
    t.eq(state(g).uiMode, UI.MOVE, 'move mode');
    await rightTap(g, x, y);
    t.eq([state(g).uiMode, rightOn(g)], [UI.ACTION, false], 'a right tap: action mode, and taps are left clicks again');
    await rightTap(g, x, y);
    t.eq(state(g).uiMode, UI.MOVE, 'again: move mode');
    await press(g, x + 80, y - 40, 80, 600);
    t.eq(state(g).touchTarget, 'move', 'a left tap elsewhere sets a move target');
    await rightTap(g, x, y);
    t.eq([state(g).uiMode, state(g).touchTarget], [UI.ACTION, null], 'a right tap after it is not held by that target');
    await rightTap(g, x, y);
    await rightTap(g, x, y, 900);
    t.eq(state(g).uiMode, UI.MENU, 'held: the movement menu');
    g.doc.querySelector('#ja2-mouse [data-act="esc"]').click();
    await sleep(500);
    t.eq(state(g).uiMode, UI.MOVE, 'the Esc button closes it');
  }, { timeout: 60000 });

  // Map_Screen_Interface_Map_Inventory.cc: slots of 72×32 from (274, 37), nine in a column; the details come up at the
  // left, over the list of the mercs. The engine reports neither, so their pictures tell. The first five slots hold
  // two magazines, two T-shirts and a stone.
  test('the sector inventory on the map: a finger resting on an item shows its details', async (t) => {
    const g = t.game, LONG = 1100;                         // TOUCH_REPEAT_TIMEOUT (Input.cc) is 750 ms
    const slot = (i) => g.std(274 + 72 * Math.floor(i / 9) + 33, 37 + 32 * (i % 9) + 14);
    const left = [...g.std(8, 130), 240, 220], right = [...g.std(346, 37), 280, 290];   // right: slots that are empty
    const same = (a, b, rect) => frameDiff(a, b, rect).ratio < 0.02;
    await g.press('m', 'KeyM', 77);
    await g.waitScreen(SCREEN.MAP, 20000);
    await sleep(600);
    const map = await g.frame();
    await g.press('i', 'KeyI', 73);
    await sleep(300);
    await press(g, ...g.std(270 + 21 * 13 + 10, 10 + 18 * 3 + 9), 80, 700);
    const list = await g.frame();
    t.ok(!same(map, list, right), 'the sector inventory is open');
    await press(g, ...slot(0), LONG, 500);
    const first = await g.frame();
    t.ok(!same(list, first, left), 'the details of the first item');
    t.ok(same(list, first, right), 'and the sector inventory stays open');
    await press(g, ...slot(2), LONG, 500);
    const other = await g.frame();
    t.ok(!same(first, other, left) && !same(list, other, left), 'another item: its own details');
    await press(g, ...g.std(130, 200), 80, 500);
    t.ok(same(list, await g.frame(), left), 'a tap on the details closes them');
    await press(g, ...slot(0), LONG, 500);
    await press(g, ...slot(40), LONG, 700);
    const closed = await g.frame();
    t.ok(same(map, closed, left) && !same(list, closed, right), 'a finger resting on an empty slot closes both, as before');
    await press(g, ...g.std(270 + 21 * 13 + 10, 10 + 18 * 3 + 9), 80, 700);
    await rightTap(g, ...slot(0));
    t.ok(!same(list, await g.frame(), right), 'a right click on an item still closes the sector inventory');
    await g.press('i', 'KeyI', 73);
    await toTactical(g);
  }, { timeout: 60000 });

  // Options_Screen.cc: the sliders at x 56, 107, 158 and y 126 to 384 of the 640×480 screen. The one touched
  // last jumped to the next finger that came down, wherever that was (Slider.cc).
  test('volume sliders: each follows its own finger and stays where it was let go', async (t) => {
    const g = t.game, X = [56, 107, 158];
    const drag = async (x, y0, y1) => {
      let pt = at(g, 65, ...g.std(x, y0));
      g.touch('touchstart', [pt]); await sleep(80);
      for (let i = 1; i <= 6; i++) { pt = at(g, 65, ...g.std(x, y0 + (y1 - y0) * i / 6)); g.touch('touchmove', [pt]); await sleep(40); }
      await sleep(100); g.touch('touchend', [pt]); await sleep(400);
    };
    // Where the knobs are, in 640×480 px: the highest light block in each column (the scale's lines are light
    // as well, but one row high). It is the knob's upper half; its middle is 8 px further down.
    const knobs = async () => {
      const f = await g.frame(), [ox, oy] = g.std(0, 0);
      return X.map((x) => {
        let run = 0, best = 0, mid = null;
        for (let y = 112; y <= 398; y++) {
          let lit = 0;
          for (let dx = -16; dx <= 16; dx++) { const i = ((oy + y) * f.w + ox + x + dx) * 4; if (f.data[i] + f.data[i + 1] + f.data[i + 2] > 200) lit++; }
          run = lit > 20 ? run + 1 : 0;
          if (run > best) { best = run; mid = Math.round(y - run / 2) + 8; }
        }
        return best > 4 ? mid : null;
      });
    };
    const near = (a, b) => a.length === b.length && a.every((v, i) => v !== null && Math.abs(v - b[i]) <= 8);
    await g.press('o', 'KeyO', 79);
    await g.waitScreen(SCREEN.OPTIONS);
    await sleep(1500);
    await drag(X[0], 250, 170);
    await drag(X[1], 250, 330);
    await drag(X[2], 380, 220);
    const set = await knobs();
    t.ok(near(set, [170, 330, 220]), 'effects 170, speech 330, music 220: ' + JSON.stringify(set));
    await press(g, ...g.std(320, 60), 80, 600);          // a tap on the title
    t.ok(near(await knobs(), set), 'a tap elsewhere moves none of them (' + JSON.stringify(await knobs()) + ')');
    await fullScreenSwitch(t, g);
    await g.press('Escape', 'Escape', 27);
    await g.waitScreen(SCREEN.GAME);
    await sleep(1000);
  }, { timeout: 60000 });

  test('Stracciatella\'s own controls: a tap opens the menu beside the target, and the gestures come back', async (t) => {
    const g = t.game, C = g.win.__ja2Controls, x = 420, y = 330;
    try {
      C.original(true);
      await press(g, x, y, 80, 700);
      const m = state(g).touchMenu;
      t.ok(m && m.mode === 'move' && m.h >= 150, 'the menu with all its buttons (' + JSON.stringify(m) + ')');
      await g.press('Escape', 'Escape', 27);
      await sleep(400);
    } finally { C.original(false); }
    await press(g, x, y, 80, 700);
    t.eq([state(g).touchMenu, state(g).touchTarget], [null, 'move'], 'gestures: a target and no menu');
    await g.press('Escape', 'Escape', 27);
    await sleep(400);
  });

  const beside = (g) => { const p = merc(g, 'Mud66').pos; return [p.x - 117, p.y - 23]; };
  async function loadTruck(t, g) {
    g.FS.writeFile(SAVES + '/' + TRUCK_SAVE.file, files.truck);
    await quickLoad(t, g, TRUCK_SAVE);
    // The state is the same sector before the load as well; nobody sits in the truck after it.
    await waitFor(() => !merc(g, 'Truck') && merc(g, 'Mud66') && merc(g, 'Mud66').pos, 30000, 'the truck to be empty');
    await sleep(1500);
    // They stand at the view's upper edge in this window: scroll up a little.
    for (let i = 0; i < 12 && merc(g, 'Mud66').pos.y < 140; i++) { await g.press('ArrowUp', 'ArrowUp', 38); await sleep(350); }
    await sleep(500);
    t.ok(merc(g, 'Mud66').pos.y >= 140, 'Mud66 well inside the view (' + JSON.stringify(merc(g, 'Mud66').pos) + ')');
  }
  const inTruck = (g) => state(g).mercs.filter((m) => m.name !== 'Truck' && m.pos && merc(g, 'Truck') &&
    m.pos.x === merc(g, 'Truck').pos.x && m.pos.y === merc(g, 'Truck').pos.y).map((m) => m.name).sort();

  test('two taps on the truck: the selected merc gets in', async (t) => {
    const g = t.game;
    await loadTruck(t, g);
    const [x, y] = beside(g);
    await press(g, x, y, 80, 250);
    t.eq(state(g).touchTarget, 'vehicle', 'the first tap: the truck is the target');
    await press(g, x, y, 80, 5000);
    t.eq(inTruck(g), ['Mud66'], 'the second: Mud66 sits in it');
  }, { timeout: 90000 });

  test('a long press on the truck with three selected: all three get in, the last ones wait for the place beside it', async (t) => {
    const g = t.game;
    await loadTruck(t, g);
    const [x, y] = beside(g), p = merc(g, 'Mud66').pos;
    // Escape with no button held used to swallow the next release: the rubber band after it stayed open.
    await press(g, 420, 330, 80, 700);
    await g.press('Escape', 'Escape', 27);
    await sleep(400);
    // Rubber band over the three.
    let pt = at(g, 64, p.x + 100, p.y - 100);
    g.touch('touchstart', [pt]);
    for (let i = 1; i <= 8; i++) { await sleep(40); pt = at(g, 64, p.x + 100 - 20 * i, p.y - 100 + 25 * i); g.touch('touchmove', [pt]); }
    await sleep(300);
    g.touch('touchend', [pt]);
    await sleep(700);
    t.eq(state(g).mercs.filter((m) => m.multi).map((m) => m.name).sort(), ['Cliff', 'Hamous', 'Mud66'], 'three selected');
    t.eq(state(g).uiMode, UI.MOVE, 'the rubber band is closed');
    await press(g, x, y, 450, 500);
    await waitFor(() => inTruck(g).length === 3, 10000, 'all three in the truck').catch(() => {});
    t.eq(inTruck(g), ['Cliff', 'Hamous', 'Mud66'], 'all three sit in it');
  }, { timeout: 90000 });

  // The page announces its band to the engine, which then leaves its cursor out until the band is there
  // (decisions/2026-12-13-drag-draws-rubber-band.md). Nobody else announces one: a mouse and Stracciatella's own
  // controls keep their cursor.
  test('no cursor flashes before a rubber band; a mouse and Stracciatella\'s own controls keep theirs', async (t) => {
    const g = t.game, C = g.win.__ja2Controls, BAND = 18;
    await loadTruck(t, g);
    const p = merc(g, 'Mud66').pos, from = [p.x + 93, p.y - 112], to = [p.x - 57, p.y + 83];
    const on = (k, a, b) => at(g, 66, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
    // Every picture the engine draws while fn runs: [mode, whether something is drawn on the ground at from].
    async function watch(fn) {
      const rec = [], W = 50, H = 40;
      let ref = null;
      g.mouse('mousemove', p.x - 200, p.y + 250, 0);
      await sleep(400);
      g.onFrame = (d, w) => {
        const c = new Uint8Array(W * H * 4);
        for (let y = 0; y < H; y++) { const i = ((from[1] - H / 2 + y) * w + from[0] - W / 2) * 4; c.set(d.subarray(i, i + W * 4), y * W * 4); }
        if (!ref) { ref = c; return; }
        let n = 0;
        for (let i = 0; i < c.length; i += 4) if (Math.abs(c[i] - ref[i]) + Math.abs(c[i + 1] - ref[i + 1]) + Math.abs(c[i + 2] - ref[i + 2]) > 60) n++;
        Promise.resolve().then(() => rec.push([state(g).uiMode, n > 15]));   // the mode is reported at the end of the frame
      };
      try { await waitFor(() => ref, 5000, 'a picture of the ground'); await fn(); await sleep(400); } finally { g.onFrame = null; }
      const i = rec.findIndex((r) => r[0] === BAND);
      return { band: i >= 0, before: (i < 0 ? rec : rec.slice(0, i)).map((r) => r[1]), end: rec.length ? rec[rec.length - 1][1] : null };
    }
    async function drag(a, b, rest) {
      g.touch('touchstart', [on(0, a, b)]);
      for (let i = 1; i <= 8; i++) { await sleep(30); g.touch('touchmove', [on(i / 8, a, b)]); }
      await sleep(rest);
      g.touch('touchend', [on(1, a, b)]);
    }
    const ours = await watch(() => drag(from, to, 200));
    t.ok(ours.band && ours.before.length > 0 && !ours.before.includes(true), 'our drag: the band, and no cursor before it (' + ours.before.length + ' pictures)');
    t.eq(state(g).mercs.filter((m) => m.multi).length, 3, 'three selected');
    const mouse = await watch(async () => {
      g.mouse('mousemove', from[0], from[1], 0); await sleep(300);
      g.mouse('mousedown', from[0], from[1], 1); await sleep(150);
      for (let i = 1; i <= 8; i++) { g.mouse('mousemove', from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8, 1); await sleep(30); }
      await sleep(100);
      g.mouse('mouseup', to[0], to[1], 0);
    });
    t.ok(mouse.band && mouse.before.includes(true), 'a mouse, right after it: its cursor, then the band');
    t.eq(state(g).mercs.filter((m) => m.multi).length, 3, 'three selected with it too');
    try {
      C.original(true);
      const own = await watch(() => drag(to, from, 500));
      t.eq([own.band, own.end], [false, true], 'Stracciatella\'s own: a drag takes the cursor along, no band');
      t.eq(g.win.Module._ja2_band_next(), 0, 'and the engine takes no announcement with them');
      await g.press('Escape', 'Escape', 27);
      await sleep(400);
    } finally { C.original(false); }
  }, { timeout: 90000 });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'no serious errors');
  });
});

// Situations built with the game's own test keys from the save beside the bar (tests/make-saves.mjs), all in
// Drassen (C13) with Cliff selected, in real time: Hitman bleeding beside him, Cliff's first aid kit in his hand;
// Cliff on a flat roof; Cliff in front of Herve at the counter; Hitman, not Cliff, on that roof with a hand grenade in
// his hand, and with it beside a house, one of whose rooms nobody has looked into, so its roof is still there. And in
// a battle, our turn: an enemy on the street below the roof with Cliff.
const WOUNDED_SAVE = { file: 'c13-wounded.sav', sector: 'C13', screen: SCREEN.GAME };
const ROOF_SAVE = { file: 'c13-on-the-roof.sav', sector: 'C13', screen: SCREEN.GAME };
const BELOW_SAVE = { file: 'c13-enemy-below.sav', sector: 'C13', screen: SCREEN.GAME };
const ENEMY_BELOW = [140, 101];                            // the middle of his figure, from Cliff's reported place
const GRENADE_SAVE = { file: 'c13-grenade-on-the-roof.sav', sector: 'C13', screen: SCREEN.GAME, who: 'Hitman' };
const HOUSE_SAVE = { file: 'c13-grenade-beside-the-house.sav', sector: 'C13', screen: SCREEN.GAME, who: 'Hitman' };
const HOUSE = { ROOF: [-210, -179], ROOM: [-317, -107] };   // the small room's roof, the large room's floor, from his place
const COUNTER_SAVE = { file: 'c13-at-the-counter.sav', sector: 'C13', screen: SCREEN.GAME };
// ShopKeeper_Interface.cc: its panel stands in the framebuffer's corner. The dealer's first item, "Transaction", "Done".
const SHOP = { SCREEN: 19, ITEM: [198, 46], DEAL: [200, 243], DONE: [345, 243] };

session('tablet 1180x706, touch, wounded, roof, talk and shop', { w: 1180, h: 706, query: 'side=0&overlay=0', touch: true }, (test) => {
  const UI = { MOVE: 2, MENU: 4 };
  const state = (g) => g.win.__ja2GameState;
  const merc = (g, name) => state(g).mercs.find((m) => m.name === name);
  const selected = (g) => state(g).mercs.filter((m) => m.sel).map((m) => m.name);
  const anim = (g) => { g.win.Module._ja2_diag(); return JSON.parse(g.win.__ja2Diag).sel.anim; };
  const BANDAGING = [93, 94, 95];                          // START_AID, GIVING_AID, END_AID (Animation_Control.h)
  async function press(g, x, y, ms, after) {
    const p = g.toClient(x, y), pt = { id: 71, x: p.x, y: p.y };
    g.touch('touchstart', [pt]); await sleep(ms); g.touch('touchend', [pt]);
    await sleep(after);
  }
  const files = {};
  async function quickLoad(t, g, save) {
    g.FS.writeFile(SAVES + '/QuickSave.sav', files[save.file]);
    const before = state(g), who = save.who || 'Cliff';
    t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of ' + save.file);
    await waitFor(() => state(g) !== before && state(g) && state(g).screen === SCREEN.GAME && state(g).sector === save.sector && merc(g, who) && merc(g, who).sel, 60000, save.file);
    await sleep(2500);
  }
  // Somebody of the sector in the middle of the view; the middle of their tile in framebuffer px.
  async function lookAt(g, name) {
    g.win.Module._ja2_world_report();
    const w = JSON.parse(g.win.__ja2World);
    g.win.Module._ja2_look_at(w.people.find((p) => p.name === name).id, 0);
    await sleep(1000);
    // On a busy computer the view slides longer than any fixed time: until everybody's place has stayed the same.
    let last = '', since = 0;
    await waitFor(() => {
      const s = state(g), m = merc(g, name), now = JSON.stringify([s.look, s.mercs.map((m) => m.pos)]);
      if (now !== last || m && !m.pos) { last = now; since = Date.now(); }
      return Date.now() - since > 500;
    }, 10000, 'the view to rest');
    return state(g).look;
  }

  test('boots and loads the save with the wounded merc', async (t) => {
    const g = t.game;
    await g.waitScreen(SCREEN.MAINMENU, 60000);
    for (const s of [WOUNDED_SAVE, ROOF_SAVE, BELOW_SAVE, GRENADE_SAVE, HOUSE_SAVE, COUNTER_SAVE]) files[s.file] = g.FS.readFile(SAVES + '/' + s.file);
    await loadTestSave(t, g, 'tap', WOUNDED_SAVE);
    const st = gameState(t, g);
    if (!st) return;
    t.eq([st.sector, st.battle, selected(g)], ['C13', false, ['Cliff']], 'C13, real time, Cliff selected');
    t.ok(merc(g, 'Hitman').pos && merc(g, 'Cliff').pos, 'both on the screen');
  }, { timeout: 150000 });

  // The engine's own rule for our mercs is the tile they stand on ("Smart cursor" off); a finger goes for the figure.
  test('a tap on the figure selects a merc, at the feet, the chest and the head', async (t) => {
    const g = t.game;
    for (const up of [12, 25, 38]) {
      for (const name of ['Hitman', 'Cliff']) {
        const p = merc(g, name).pos;
        await press(g, p.x, p.y - up, 80, 900);
        t.eq(selected(g), [name], name + ', ' + up + ' px above the tile');
      }
    }
    // The selected merc's own figure does not hide the tile behind him.
    const c = merc(g, 'Cliff').pos;
    await press(g, c.x, c.y - 25, 80, 900);
    t.eq([selected(g), state(g).touchTarget], [['Cliff'], 'move'], 'a tap on the selected one is a tap on the tile behind him');
    await g.press('Escape', 'Escape', 27);
    await sleep(400);
  }, { timeout: 60000 });

  // The engine takes any two taps within 600 ms for a double tap and dropped the second one when it was somewhere
  // else (patch 0039); the page takes two taps within 30 px for one, also on two mercs side by side (mercAt).
  test('two quick taps on two mercs: the second one is selected too', async (t) => {
    const g = t.game;
    for (const [dx, what] of [[0, 'on the middle of each'], [8, 'closer together than a double tap\'s two taps may be']]) {
      for (const [a, b] of [['Hitman', 'Cliff'], ['Cliff', 'Hitman']]) {
        const p = merc(g, a).pos, q = merc(g, b).pos, s = Math.sign(q.x - p.x) * dx;
        await press(g, p.x + s, p.y - 25, 80, 150);
        await press(g, q.x - s, q.y - 25, 80, 1100);
        t.eq(selected(g), [b], a + ', then ' + b + ', ' + what + ' (' + Math.abs(q.x - p.x - 2 * s) + ' px)');
        await sleep(400);
      }
    }
    await press(g, merc(g, 'Cliff').pos.x, merc(g, 'Cliff').pos.y - 25, 80, 900);
    t.eq(selected(g), ['Cliff'], 'Cliff again');
    // On the ground: the target goes along to the second place, so a later tap there is Do.
    const c = merc(g, 'Cliff').pos, to = [c.x - 80, c.y + 30];
    await press(g, c.x - 20, c.y + 50, 80, 200);
    await press(g, ...to, 80, 1200);
    t.eq(state(g).touchTarget, 'move', 'two taps on the ground: a target');
    await press(g, ...to, 80, 5000);
    const now = merc(g, 'Cliff').pos;
    t.ok(Math.abs(now.x - to[0]) <= 20 && Math.abs(now.y - 10 - to[1]) <= 10, 'at the second place: a tap there sends Cliff to it (' + [now.x - to[0], now.y - to[1]] + ')');
  }, { timeout: 60000 });

  // The menu of the game before was still there after loading, and its region took the taps on the battlefield (patch 0040).
  test('a savegame loaded while the movement menu is open: no menu, and a tap selects', async (t) => {
    const g = t.game, c = merc(g, 'Cliff').pos;
    await press(g, c.x, c.y - 30, 450, 1000);
    t.eq(state(g).uiMode, UI.MENU, 'the menu is open');
    await quickLoad(t, g, WOUNDED_SAVE);
    t.eq([state(g).uiMode, selected(g)], [UI.MOVE, ['Cliff']], 'loaded');
    const h = merc(g, 'Hitman').pos;
    await press(g, h.x, h.y - 25, 80, 900);
    t.eq(selected(g), ['Hitman'], 'one tap selects Hitman');
    await press(g, merc(g, 'Cliff').pos.x, merc(g, 'Cliff').pos.y - 25, 80, 900);
    t.eq(selected(g), ['Cliff'], 'and one Cliff');
  }, { timeout: 90000 });

  test('a long press on the figure of the selected merc: the movement menu', async (t) => {
    const g = t.game, c = merc(g, 'Cliff').pos;
    await press(g, c.x, c.y - 30, 450, 1000);
    t.eq(state(g).uiMode, UI.MENU, 'on his chest');
    await g.press('Escape', 'Escape', 27);
    await sleep(600);
    t.eq(state(g).uiMode, UI.MOVE, 'Escape closes it');
  });

  test('a long press on the wounded merc bandages him, on the chest too', async (t) => {
    const g = t.game, h = merc(g, 'Hitman').pos;
    await press(g, h.x, h.y - 30, 450, 300);
    let seen = null;
    await waitFor(() => (seen = anim(g), BANDAGING.includes(seen)), 8000, 'Cliff to bandage (animation ' + seen + ')').catch(() => {});
    t.ok(BANDAGING.includes(seen), 'Cliff bandages him (animation ' + seen + ')');
    t.eq(selected(g), ['Cliff'], 'and stays selected');
    await sleep(2000);
  }, { timeout: 30000 });

  // With the roofs shown the engine draws everything one storey (50 px) lower: the places it reports go along.
  test('on the roof: the reported places are right in both views, and a merc is found there', async (t) => {
    const g = t.game;
    await quickLoad(t, g, ROOF_SAVE);
    const level = async () => { await g.press('Tab', 'Tab', 9); await sleep(900); };
    const look = await lookAt(g, 'Cliff'), c0 = merc(g, 'Cliff').pos.y;
    t.eq(look && look.y, c0, 'the ring stands where he is reported');
    await level();
    const dy = merc(g, 'Cliff').pos.y - c0;
    t.eq(Math.abs(dy), 50, 'the other view: one storey off');
    if (dy < 0) await level();                              // the save opened with the roofs shown
    const c = merc(g, 'Cliff').pos;
    await press(g, c.x, c.y - 20, 450, 1000);
    t.eq(state(g).uiMode, UI.MENU, 'a long press on Cliff on the roof: his movement menu');
    await g.press('Escape', 'Escape', 27);
    await sleep(600);
    // A double tap three tiles on; the middle of a tile lies 10 px above the reported place.
    await press(g, c.x + 60, c.y + 20, 80, 110);
    await press(g, c.x + 60, c.y + 20, 80, 4000);
    const now = merc(g, 'Cliff').pos;
    t.eq([now.x - c.x, now.y - c.y], [60, 30], 'a double tap on the roof: he walks to that tile');
  }, { timeout: 90000 });

  // The engine looked for a target only on the level shown: from a roof the player had to press Level first.
  test('on the roof: a tap on an enemy on the street aims at him and Do shoots, without Level', async (t) => {
    const g = t.game, AIMING = 7;                           // CONFIRM_ACTION_MODE
    await quickLoad(t, g, BELOW_SAVE);
    t.eq([state(g).battle, state(g).ourTurn], [true, true], 'a battle, our turn');
    const level = async () => { await g.press('Tab', 'Tab', 9); await sleep(900); };
    await lookAt(g, 'Cliff');
    const y0 = merc(g, 'Cliff').pos.y;
    await level();
    if (merc(g, 'Cliff').pos.y < y0) await level();         // the roofs are shown now
    const c = merc(g, 'Cliff').pos, ap = merc(g, 'Cliff').ap, him = [c.x + ENEMY_BELOW[0], c.y + ENEMY_BELOW[1]];
    await press(g, him[0] - 80, him[1], 80, 1000);
    t.eq([state(g).touchTarget, state(g).touchMenu], ['move', null], 'beside him: no shot');
    // The move target goes first: with one shown, the engine takes a few frames to change to aiming, and on a busy
    // computer the page's tap can be over before that, on whichever level the enemy is.
    await g.press('Escape', 'Escape', 27);
    await sleep(800);
    t.eq(state(g).touchTarget, null, 'Esc: no target');
    g.win.aimSetting.set(false);                            // the page's option (page/options.js)
    await press(g, ...him, 80, 1000);
    t.eq([state(g).touchTarget === 'shoot', state(g).uiMode === AIMING], [false, false], 'with "Level shown" on the options screen: no shot, as in the original');
    await g.press('Escape', 'Escape', 27);
    await sleep(800);
    g.win.aimSetting.set(true);
    await press(g, ...him, 80, 1200);
    t.eq([state(g).touchTarget, state(g).uiMode], ['shoot', AIMING], 'on him: the shot menu');
    t.eq(merc(g, 'Cliff').pos, c, 'the view has not moved');
    const m = state(g).touchMenu;
    if (!t.ok(m, 'its buttons are there')) return;
    await press(g, m.x + m.w / 2, m.y + m.h - 24, 80, 4000);
    t.ok(merc(g, 'Cliff').ap < ap, 'Do: he shoots (' + ap + ' to ' + merc(g, 'Cliff').ap + ' action points)');
    t.eq(merc(g, 'Cliff').pos, c, 'and the roofs are still shown');
  }, { timeout: 90000 });

  // A throw goes to what is seen under the finger. With the roofs shown the picture lies 50 px lower, and a roof is
  // drawn 50 px above its tile: the pointer's own tile is another one than the ground or the roof seen there.
  const engineDiag = (g) => { g.win.Module._ja2_diag(); return JSON.parse(g.win.__ja2Diag); };
  const hitman = (g) => merc(g, 'Hitman').pos;
  async function showRoofs(g, on) {
    await lookAt(g, 'Hitman');
    const level = async () => { await g.press('Tab', 'Tab', 9); await sleep(900); };
    const y0 = hitman(g).y;
    await level();
    if ((hitman(g).y > y0) !== on) await level();
  }
  // The tile the engine names at a place, from Hitman's, on the level shown.
  async function tileAt(g, dx, dy) {
    const c = hitman(g);
    await press(g, c.x + dx, c.y + dy, 80, 900);
    const tile = engineDiag(g).cursor;
    await g.press('Escape', 'Escape', 27);
    await sleep(500);
    return tile;
  }
  // The next tap is a right click then.
  async function twoFingerTap(g, x, y) {
    const at = (id, x) => { const p = g.toClient(x, y); return { id, x: p.x, y: p.y }; };
    const a = at(72, x - 40), b = at(73, x + 40);
    g.touch('touchstart', [a]); await sleep(20); g.touch('touchstart', [a, b], [b]); await sleep(80);
    g.touch('touchend', [a, b], [b]); g.touch('touchend', [a], [a]); await sleep(150);
  }
  // Hitman aims his grenade there: a two-finger tap and a tap (the right click) for the action mode, then a tap.
  // true when the game takes the place as the target.
  async function aimAt(g, dx, dy) {
    const c = hitman(g), x = c.x + dx, y = c.y + dy;
    await twoFingerTap(g, x, y);
    await press(g, x, y, 80, 900);
    await press(g, x, y, 80, 1000);
    return state(g).touchTarget === 'action' && state(g).uiMode === 7;   // CONFIRM_ACTION_MODE
  }
  // And throws it with one more tap: the pointer's own tile, and where the throw goes.
  async function throwAt(t, g, dx, dy) {
    t.ok(await aimAt(g, dx, dy), 'the first tap: the target');
    const c = hitman(g), cursor = engineDiag(g).cursor;
    await press(g, c.x + dx, c.y + dy, 80, 1800);
    const s = engineDiag(g).sel;
    return { cursor, tile: s.target, level: s.targetLevel };
  }

  test('on the roof: a grenade goes to the ground seen under the finger, on the roof to the roof, without Level', async (t) => {
    const g = t.game;
    await quickLoad(t, g, GRENADE_SAVE);
    await showRoofs(g, false);
    const street = await tileAt(g, 260, 20);                // the tile of that place on the street
    await showRoofs(g, true);
    const down = await throwAt(t, g, 260, 20);
    t.eq([down.tile, down.level], [street, 0], 'onto the street: the tile seen there, on the ground');
    t.ok(down.cursor !== street, 'which is not the pointer\'s own');

    await quickLoad(t, g, GRENADE_SAVE);
    await showRoofs(g, true);
    const up = await throwAt(t, g, -120, -20);
    t.eq([up.tile, up.level], [up.cursor, 1], 'onto the roof: the roof');

    await quickLoad(t, g, GRENADE_SAVE);
    await showRoofs(g, true);
    g.win.aimSetting.set(false);
    try {
      const off = await throwAt(t, g, 260, 20);
      t.eq([off.tile, off.level], [off.cursor, 1], 'with "Level shown" on the options screen: the pointer\'s own tile, up there, as in the original');
    } finally { g.win.aimSetting.set(true); }
  }, { timeout: 90000 });

  // A load puts the game's clock back. The engine told double clicks by it: a right click at the time of the last one
  // before the load was the second half of a double click, and lost (Real_Time_Input.cc).
  test('a right click after a quick load counts, also at the game\'s time of the last one before it', async (t) => {
    const g = t.game, ACTION = 3;                           // ACTION_MODE
    // A two-finger tap, then a tap: the game's clock when it has changed to the action mode, else null.
    const rightClick = async (from) => {
      const c = hitman(g), x = c.x + 260, y = c.y + 20;
      await twoFingerTap(g, x, y);
      await waitFor(() => engineDiag(g).clock >= from, 20000, 'the time of the last click');
      const p = g.toClient(x, y), pt = { id: 71, x: p.x, y: p.y };
      g.touch('touchstart', [pt]); await sleep(60); g.touch('touchend', [pt]);
      return waitFor(() => state(g).uiMode === ACTION, 1500).then(() => engineDiag(g).clock, () => null);
    };
    await quickLoad(t, g, GRENADE_SAVE);
    let last = await rightClick(engineDiag(g).clock + 2500);
    if (!t.ok(last, 'the first one: the action mode')) return;
    // Within 300 ms after the last one's time. A busy computer may miss that: then once more.
    for (let i = 0, off = -1; i < 4 && !(off >= 0 && off < 300); i++) {
      await quickLoad(t, g, GRENADE_SAVE);
      const now = await rightClick(last - 80);
      if (!t.ok(now, 'after the load, from ' + (last - 80) + ' on: the action mode')) return;
      off = now - last; last = now;
      t.note('the click came ' + off + ' ms after the time of the last one');
    }
  }, { timeout: 120000 });

  test('on the ground: a grenade goes onto a roof that is seen, into a room whose roof is gone', async (t) => {
    const g = t.game;
    await quickLoad(t, g, HOUSE_SAVE);
    await showRoofs(g, true);
    const roof = await tileAt(g, ...HOUSE.ROOF);            // the tile of that place on the roof
    await showRoofs(g, false);
    const up = await throwAt(t, g, ...HOUSE.ROOF);
    t.eq([up.tile, up.level], [roof, 1], 'onto the roof: the tile seen there, on the roof');
    t.ok(up.cursor !== roof, 'which is not the pointer\'s own');

    await quickLoad(t, g, HOUSE_SAVE);
    await showRoofs(g, false);
    const room = await throwAt(t, g, ...HOUSE.ROOM);
    t.eq([room.tile, room.level], [room.cursor, 0], 'into the room that is seen: its floor');

    await quickLoad(t, g, HOUSE_SAVE);
    await showRoofs(g, false);
    g.win.aimSetting.set(false);
    try {
      const off = await throwAt(t, g, ...HOUSE.ROOF);
      t.eq([off.tile, off.level], [off.cursor, 0], 'with "Level shown": the pointer\'s own tile on the ground, as in the original');
    } finally { g.win.aimSetting.set(true); }
  }, { timeout: 120000 });

  test('at the counter: a double tap talks to Herve, Buy opens his shop, Done leaves it', async (t) => {
    const g = t.game;
    await quickLoad(t, g, COUNTER_SAVE);
    const h = await lookAt(g, 'Herve');
    t.ok(h && h.seen, 'Herve is in sight');
    await press(g, h.x, h.y - 25, 80, 110);
    await press(g, h.x, h.y - 25, 80, 300);
    await waitFor(() => state(g).talking === 'panel', 10000, 'the talk panel').catch(() => {});
    if (!t.eq(state(g).talking, 'panel', 'the talk panel is open')) return;
    await sleep(1500);
    // The panel's fifth button, "Kaufen". The first tap may only cut the greeting short.
    for (let i = 0; i < 6 && state(g).screen !== SHOP.SCREEN; i++) await press(g, h.x + 44, h.y + 9, 80, 2500);
    if (!t.eq(state(g).screen, SHOP.SCREEN, 'the shop is open')) return;
    await sleep(1500);
    const BALANCE = [14, 262, 64, 14];                     // "Kontostand"; Herve's speech stays above it
    const before = await g.frame();
    // Herve's greeting covers the deal; a tap may only cut his speech short.
    for (let i = 0; i < 4 && g.win.__ja2Screen === SHOP.SCREEN && frameDiff(before, await g.frame(), BALANCE, 24).ratio < 0.01; i++) {
      await press(g, ...SHOP.ITEM, 80, 1200);
      await press(g, ...SHOP.DEAL, 80, 1200);
      await g.press('Enter', 'Enter', 13);                 // "Pay from your account?" Yes
      await sleep(2000);
    }
    t.ok(frameDiff(before, await g.frame(), BALANCE, 24).ratio >= 0.01, 'an item and Transaction: paid from the account');
    for (let i = 0; i < 6 && state(g).screen === SHOP.SCREEN; i++) await press(g, ...SHOP.DONE, 80, 2500);
    t.eq(state(g).screen, SCREEN.GAME, 'Done: back on the battlefield');
  }, { timeout: 120000 });

  test('no serious errors in the session', async (t) => {
    t.eq(seriousErrors(t.game), [], 'no serious errors');
  });
});

// The ways out of a sector as buttons on the battlefield (play/page/exits.js, WebExits.cc;
// decisions/2026-12-30-exit-icons.md). D13: real time, all four in front of Drassen's mine.
const MINE_SAVE = { file: 'd13-at-the-mine.sav', sector: 'D13', screen: SCREEN.GAME };
// On the tablet the map is at 1x: the tests need the south edge and the truck in view.
[['tablet 1194x834', { w: 1194, h: 834, touch: true, dpr: 2, query: 'scale=1&controls=1.5' }], ['phone 734x393', { w: 734, h: 393, touch: true, dpr: 3, sizes: 'default' }]].forEach(([device, opts]) => {
  session(device + ', touch, exits', opts, (test) => {
    const UI = { MOVE: 2, LEAVE: 17 };                     // MOVE_MODE, EXITSECTORMENU_MODE (Handle_UI.h)
    const state = (g) => g.win.__ja2GameState;
    const $ = (g, sel) => g.doc.querySelector(sel);
    const exit = (g, dir) => (state(g).exits || []).find((e) => e.dir === dir);
    const button = (g, dir) => $(g, '#ja2-exits button[data-dir="' + dir + '"]');
    const dirs = (g) => (state(g).exits || []).map((e) => e.dir).sort();
    const still = (g) => { g.win.Module._ja2_diag(); const s = JSON.parse(g.win.__ja2Diag).sel; return s.grid === s.final; };
    const grid = (g) => { g.win.Module._ja2_diag(); return JSON.parse(g.win.__ja2Diag).sel.grid; };
    // A tap on an exit's button, only if it is really on top there.
    async function tapExit(t, g, dir, after) {
      const e = button(g, dir), r = e && shown(e) && e.getBoundingClientRect();
      const at = r && g.doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (t.ok(at && (at === e || e.contains(at)), 'the button "' + dir + '" is on top where a finger lands')) e.click();
      await sleep(after || 1200);
    }
    // On a busy computer the view slides, and menus open, later than any fixed time.
    const soon = (f) => waitFor(f, 10000).then(() => true, () => false);
    async function quickLoad(t, g, save, data) {
      g.FS.writeFile(SAVES + '/QuickSave.sav', data);
      const from = g.screens.length;
      t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of ' + save.file);
      await waitFor(() => g.screens.length > from, 15000, 'the load to start');
      // Two saves in one sector look the same, and the old game shows once more between two fades: wait for rest.
      let n = 0, since = 0;
      await waitFor(() => {
        if (g.screens.length !== n){ n = g.screens.length; since = Date.now(); }
        return Date.now() - since > 2500 && state(g).screen === SCREEN.GAME && state(g).sector === save.sector && state(g).exits;
      }, 60000, save.file);
    }
    const files = {};

    test('the switch under the book shows them, and the page remembers it', async (t) => {
      const g = t.game;
      await g.waitScreen(SCREEN.MAINMENU, 60000);
      for (const s of [MINE_SAVE, WOUNDED_SAVE, ROOF_SAVE, TRUCK_SAVE, SAVE]) files[s.file] = g.FS.readFile(SAVES + '/' + s.file);
      await loadTestSave(t, g, 'tap', MINE_SAVE);
      t.eq(state(g).exits, null, 'off at first: the engine reports none');
      t.ok(shown($(g, '#ja2-exits-btn')) && !shown($(g, '#ja2-exits')), 'the switch is there, no exits');
      checkOverlaps(t, g, 'the switch');
      $(g, '#ja2-exits-btn').click();
      await waitFor(() => state(g).exits, 5000, 'the exits');
      await sleep(1200);
      t.eq(dirs(g), ['down', 'east', 'north', 'south', 'west'], 'the four edges and the mine');
      t.eq(['north', 'east', 'south', 'west', 'down'].map((d) => button(g, d).textContent), ['C13', 'D14', 'E13', 'D12', 'Level 1'], 'each says where it leads');
      t.eq(g.win.localStorage.getItem('ja2_exits'), '1', 'remembered');
      checkOverlaps(t, g, 'the exits');
      const gb = $(g, '#ja2-guide-btn');
      gb.click(); await sleep(1300);
      t.ok(!shown($(g, '#ja2-exits')) && !shown($(g, '#ja2-exits-btn')), 'not over the guide');
      g.win.__ja2Guide.close(); await sleep(1300);
      t.ok(shown($(g, '#ja2-exits')), 'back after it');
    }, { timeout: 150000 });

    test('the switch beside it: aim at both levels, or only at the one shown', async (t) => {
      const g = t.game, b = $(g, '#ja2-aim-btn'), M = g.win.Module, tell = M._ja2_aim_any_level, told = [];
      if (!t.ok(b && shown(b), 'the switch is there')) return;
      const r = b.getBoundingClientRect(), key = () => g.win.localStorage.getItem('ja2_aim'), on = () => b.classList.contains('on');
      t.ok(b.contains(g.doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)), 'on top where a finger lands');
      M._ja2_aim_any_level = (x) => { told.push(x); tell(x); };
      try {
        t.eq([on(), key()], [true, null], 'on at first');
        b.click();
        t.eq([on(), key(), told, g.win.aimSetting.both()], [false, 'shown', [0], false], 'off: remembered, and told to the engine');
        b.click();
        t.eq([on(), key(), told, g.win.aimSetting.both()], [true, null, [0, 1], true], 'and on again');
      } finally { M._ja2_aim_any_level = tell; }
    }, { timeout: 30000 });

    test('an exit out of view: a tap goes there', async (t) => {
      const g = t.game, at = grid(g);
      for (const d of ['east', 'south', 'north']) {
        t.ok(!exit(g, d).on && button(g, d).classList.contains('away'), d + ': out of view, and the button shows it');
        await tapExit(t, g, d, 300);
        t.ok(await soon(() => exit(g, d) && exit(g, d).on && !button(g, d).classList.contains('away')), d + ': in view now');
        await sleep(600);                                    // the view at rest
      }
      checkOverlaps(t, g, 'at the north edge');
      t.eq([grid(g), state(g).uiMode], [at, UI.MOVE], 'nobody walked, no menu');
    }, { timeout: 60000 });

    test('into the mine and out of it, with taps on the buttons only', async (t) => {
      const g = t.game;
      await tapExit(t, g, 'down', 300);
      await soon(() => state(g).uiMode === UI.LEAVE && !state(g).exits);
      t.eq(state(g).uiMode, UI.LEAVE, 'the squad stands at the mine: the menu that asks who leaves');
      t.ok(state(g).exits === null && !shown($(g, '#ja2-exits')), 'no buttons over it');
      await sleep(1000);                                     // the menu's first frames take no key
      await g.press('Enter', 'Enter', 13);
      await waitFor(() => state(g).level === 1 && state(g).screen === SCREEN.GAME && state(g).exits, 30000, 'the mine');
      t.ok(!shown($(g, '#ja2-aim-btn')), 'one level only down here: no switch for the aim');
      await sleep(2500);
      // Its south edge leads on, too, but nobody has seen it yet.
      t.eq(dirs(g), ['up'], 'the way up; nothing that is still in the dark');
      t.eq(button(g, 'up').textContent, 'Surface', 'and where it leads');
      if (exit(g, 'up').on) {
        const s = g.win.__ja2View.scale, b = button(g, 'up').getBoundingClientRect();
        const hidden = state(g).mercs.filter((m) => m.pos).filter((m) => {
          const p = g.toClient(m.pos.x, m.pos.y);
          return b.right > p.x - 12 * s && b.left < p.x + 12 * s && b.bottom > p.y - 50 * s && b.top < p.y;
        });
        t.eq(hidden.map((m) => m.name), [], 'the button hides nobody who stands there');
      }
      checkOverlaps(t, g, 'in the mine');
      await tapExit(t, g, 'up', 300);
      await soon(() => state(g).uiMode === UI.LEAVE);
      t.eq(state(g).uiMode, UI.LEAVE, 'the menu');
      await sleep(1000);
      await g.press('Enter', 'Enter', 13);
      await waitFor(() => state(g).level === 0 && state(g).screen === SCREEN.GAME && state(g).exits, 30000, 'the surface');
      await sleep(2000);
    }, { timeout: 120000 });

    if (opts.w > 1000) {
      test('too far away: the first tap sends the merc, the second one opens the menu', async (t) => {
        const g = t.game;
        await quickLoad(t, g, WOUNDED_SAVE, files[WOUNDED_SAVE.file]);
        const at = grid(g);
        t.ok(exit(g, 'south').on, 'the south edge is in view');
        await tapExit(t, g, 'south', 300);
        await soon(() => !still(g));
        await waitFor(() => still(g), 40000, 'Cliff to arrive');
        t.ok(grid(g) !== at && state(g).uiMode === UI.MOVE, 'he walked, no menu yet');
        await tapExit(t, g, 'south', 300);
        await soon(() => state(g).uiMode === UI.LEAVE);
        t.eq(state(g).uiMode, UI.LEAVE, 'there: the menu');
        await g.press('Escape', 'Escape', 27);
        await waitFor(() => state(g).exits, 5000, 'the menu to close');
      }, { timeout: 120000 });

      test('zoomed in: a tap moves what is shown to the exit', async (t) => {
        const g = t.game, z = g.win.__ja2Zoom, e = exit(g, 'south');
        z.set(2, 0, 0); await sleep(1200);
        t.ok(e.on && button(g, 'south').classList.contains('away'), 'on the engine\'s view, but not on what is shown');
        await tapExit(t, g, 'south', 1200);
        t.ok(!button(g, 'south').classList.contains('away') && z.get().oy > 100 && state(g).uiMode === UI.MOVE, 'shown now, no menu (' + z.get().oy + ')');
        z.reset(); await sleep(600);
      }, { timeout: 60000 });

      // decisions/2026-12-31-the-game-waits-while-the-guide-is-open.md
      test('the game waits while the guide is open, and goes on where it was', async (t) => {
        const g = t.game, clock = () => { g.win.Module._ja2_diag(); return JSON.parse(g.win.__ja2Diag).clock; }, WAIT = 4000;
        await quickLoad(t, g, WOUNDED_SAVE, files[WOUNDED_SAVE.file]);
        const from = grid(g);
        await tapExit(t, g, 'south', 100);
        await waitFor(() => !still(g) && grid(g) !== from, 10000, 'Cliff to walk');
        $(g, '#ja2-guide-btn').click();
        const now = () => [g.win.__ja2Frame, grid(g), clock()], held = now(), st = state(g);
        t.ok(g.doc.getElementById('ja2-guide') && !still(g), 'opened while he is on his way');
        await sleep(WAIT);
        t.eq(now(), held, 'no frame, no step, no time');
        t.ok(state(g) === st, 'and nothing new from the game');
        g.win.__ja2Guide.close();
        await waitFor(() => g.win.__ja2Frame > held[0] + 1, 3000, 'the frames to go on');
        const passed = clock() - held[2];
        t.ok(passed > 0 && passed < WAIT / 2, 'the time in the guide does not count: ' + passed + ' ms');
        await waitFor(() => still(g), 40000, 'Cliff to arrive');
        t.ok(grid(g) !== held[1], 'he went on');
        const log = g.win.__ja2Flight.text().split('=== Recorder, the run before')[0], since = log.slice(log.lastIndexOf('the game waits'));
        t.ok(/the game goes on/.test(since) && !/nopump|stuck/.test(since), 'the recorder knows why no frames came');
      }, { timeout: 120000 });

      test('on a roof, and in a battle: the game says why not, nobody walks', async (t) => {
        const g = t.game;
        await quickLoad(t, g, ROOF_SAVE, files[ROOF_SAVE.file]);
        let at = grid(g);
        for (let i = 0; i < 2 && !state(g).messages.length; i++) await tapExit(t, g, 'south', 2500);   // the first one may only go there
        t.eq([state(g).messages.length, grid(g), state(g).uiMode], [1, at, UI.MOVE], 'on the roof: ' + state(g).messages.join());
        g.FS.writeFile(SAVES + '/QuickSave.sav', files[SAVE.file]);
        t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of the battle');
        await g.waitScreen(SCREEN.MAP, 60000);
        await sleep(1000);
        await toTactical(g);
        await waitFor(() => state(g).battle && state(g).exits, 20000, 'the battle');
        at = grid(g);
        const ap = state(g).mercs.map((m) => m.ap), far = dirs(g).find((d) => d === 'south') || dirs(g)[0];
        for (let i = 0; i < 2 && !state(g).messages.length; i++) await tapExit(t, g, far, 2500);
        t.eq([state(g).messages.length > 0, grid(g), state(g).mercs.map((m) => m.ap)], [true, at, ap], 'in the battle: ' + state(g).messages.join());
      }, { timeout: 150000 });
    }

    test('a vehicle: a tap gets in, another one gets everybody out; no edges from inside it', async (t) => {
      const g = t.game, M = g.win.Module, who = (name) => state(g).mercs.find((m) => m.name === name);
      const inside = () => state(g).mercs.filter((m) => m.name !== 'Truck' && m.pos && who('Truck') && who('Truck').pos &&
        m.pos.x === who('Truck').pos.x && m.pos.y === who('Truck').pos.y).map((m) => m.name).sort();
      await quickLoad(t, g, TRUCK_SAVE, files[TRUCK_SAVE.file]);
      t.eq(dirs(g), ['east', 'in', 'north', 'south', 'west'], 'the truck is offered beside the edges');
      t.eq(button(g, 'in').textContent, 'Get in', 'and says for what');
      checkOverlaps(t, g, 'beside the truck');
      await tapExit(t, g, 'in', 300);
      await soon(() => exit(g, 'out'));
      t.eq([inside(), dirs(g)], [['Mud66'], ['drive', 'out']], 'Mud66 sits in it; getting out and driving off are offered, no edges');
      checkOverlaps(t, g, 'in the truck');
      // Over an edge the engine sends a vehicle without its people, and across the battlefield it never arrives.
      const at = grid(g);
      t.eq(M._ja2_exit(-1), 1, 'a late tap on the edge beside it');
      t.ok(await soon(() => state(g).messages.length), 'is refused: ' + state(g).messages.join());
      t.eq([state(g).uiMode, who('Truck').sel, grid(g), still(g)], [UI.MOVE, true, at, true], 'no menu, and the truck stays');
      await sleep(800);                                      // a "Get out" that has just come takes no tap
      await tapExit(t, g, 'out', 300);
      await soon(() => exit(g, 'in'));
      t.eq([inside(), who('Mud66').sel], [[], true], 'out again, and selected');
      if (opts.w < 1000) return;
      const p = state(g).mercs.filter((m) => m.name !== 'Truck').map((m) => m.pos), X = p.map((q) => q.x), Y = p.map((q) => q.y);
      const a = g.toClient(Math.max(...X) + 60, Math.max(8, Math.min(...Y) - 70)), b = g.toClient(Math.min(...X) - 60, Math.max(...Y) + 40);
      const finger = (f) => [{ id: 81, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }];
      const three = ['Cliff', 'Hamous', 'Mud66'], grouped = () => state(g).mercs.filter((m) => m.multi).length >= 3;
      // The first touch only closes the game's message box when it is still up.
      for (let n = 0; n < 2 && !grouped(); n++) {
        g.touch('touchstart', finger(0)); await sleep(100);
        for (let i = 1; i <= 8; i++) { g.touch('touchmove', finger(i / 8)); await sleep(50); }
        await sleep(300); g.touch('touchend', finger(1));
        await sleep(1200);
      }
      await tapExit(t, g, 'in', 300);
      await soon(() => inside().length === 3);
      t.eq(inside(), three, 'all three of a group get in');
      await sleep(1000);
      await tapExit(t, g, 'out', 300);
      await soon(() => exit(g, 'in'));
      t.eq([inside(), state(g).mercs.filter((m) => m.multi && m.pos).map((m) => m.name).sort()], [[], three], 'and out, still one group');
    }, { timeout: 120000 });

    test('some in the vehicle, some on foot: each goes their own way', async (t) => {
      const g = t.game, M = g.win.Module, names = () => state(g).mercs.map((m) => m.name).sort();
      await quickLoad(t, g, TRUCK_SAVE, files[TRUCK_SAVE.file]);
      await tapExit(t, g, 'in', 300);
      await soon(() => exit(g, 'drive'));
      const hamous = state(g).mercs.find((m) => m.name === 'Hamous');
      t.eq(M._ja2_select(hamous.id, 1), 1, 'Mud66 in the truck, then Hamous selected, who stayed outside');
      await soon(() => exit(g, 'north') && exit(g, 'out'));
      t.eq(dirs(g), ['drive', 'east', 'in', 'north', 'out', 'south', 'west'], 'the edges for him; at the truck everything');
      await sleep(800);
      checkOverlaps(t, g, 'beside the truck with somebody in it');
      const at = grid(g);
      await tapExit(t, g, 'drive', 300);
      await g.waitScreen(SCREEN.MAP, 30000);
      await sleep(1500);
      const south = g.std(270 + 12 * 21 + 10, 10 + 7 * 18 + 9);            // G12 (Map_Screen_Interface_Map.h)
      await g.tap(...south); await sleep(1200);
      await g.tap(...south);                                               // the game asks for a second one
      await soon(() => names().length === 2);
      t.eq(names(), ['Cliff', 'Hamous'], 'the truck is on its way with Mud66, the others are still there');
      // Escape closes the message first, then drops the selection, and only then leaves the map.
      for (let i = 0; i < 5 && state(g).screen === SCREEN.MAP; i++) { await g.press('Escape', 'Escape', 27); await waitFor(() => state(g).screen !== SCREEN.MAP, 2500).catch(() => 0); }
      await g.waitScreen(SCREEN.GAME, 20000);
      await soon(() => state(g).exits);
      t.eq([dirs(g), grid(g)], [['east', 'north', 'south', 'west'], at], 'nobody else has moved, and the edges are theirs');
      for (let i = 0; i < 3 && state(g).uiMode !== UI.LEAVE; i++) { await tapExit(t, g, 'north', 300); await waitFor(() => state(g).uiMode === UI.LEAVE, 6000).catch(() => 0); }
      t.eq(state(g).uiMode, UI.LEAVE, 'on foot over the edge: the menu that asks who leaves');
      await sleep(1000);
      await g.press('Escape', 'Escape', 27);
      await waitFor(() => state(g).exits, 5000, 'the menu to close');
    }, { timeout: 120000 });

    test('the switch takes them away again', async (t) => {
      const g = t.game;
      await waitFor(() => shown($(g, '#ja2-exits-btn')), 5000, 'the switch');
      $(g, '#ja2-exits-btn').click();
      await waitFor(() => state(g).exits === null, 5000, 'the exits to go');
      t.ok(!shown($(g, '#ja2-exits')), 'no buttons');
      t.eq(g.win.localStorage.getItem('ja2_exits'), null, 'and forgotten');
    });

    test('no serious errors in the session', async (t) => { t.eq(seriousErrors(t.game), [], 'no serious errors'); });
  });
});

// The controls in a size of their own (page/menus.js, WebMenus.cc;
// decisions/2026-12-31-controls-size-apart-from-the-map.md): what a new player gets, the panel, the buttons and the
// engine's menus bigger than the map, and taps on the enlarged menus.
[['tablet 1194x834', { w: 1194, h: 834, touch: true, dpr: 2, sizes: 'default' }], ['phone 734x393', { w: 734, h: 393, touch: true, dpr: 3, sizes: 'default' }]].forEach(([device, opts]) => {
  session(device + ', touch, size of the controls', opts, (test) => {
    const UI = { MOVE: 2, MENU: 4 }, SIZE = 1.5, MAP = opts.w > 1000 ? 1.25 : 734 / (640 + 247);   // a phone's map takes what it gets
    const state = (g) => g.win.__ja2GameState, near = (a, b, d) => Math.abs(a - b) <= (d || 1);
    const menu = (g, kind) => state(g).menus.find((m) => m.k === kind);
    const copies = (g) => Array.from(g.doc.querySelectorAll('#ja2-menus canvas')).filter(shown);
    // The enlarged copy of box i of a menu: the copies are in the order of the menus and their boxes. In the shop
    // the engine's menus inside the trader's part have none of their own.
    function copy(g, kind, i) {
      let n = 0;
      for (const m of state(g).menus) { if (m.k === kind) return copies(g)[n + (i || 0)]; n += m.r.length; }
      return null;
    }
    // A finger on the page at (x, y), on whatever is on top there.
    async function finger(g, x, y, ms, after) {
      const w = g.win, e = g.doc.elementFromPoint(x, y) || g.canvas;
      const mk = () => new w.Touch({ identifier: 81, target: e, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
      e.dispatchEvent(new w.TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [mk()], targetTouches: [mk()], changedTouches: [mk()] }));
      await sleep(ms);
      e.dispatchEvent(new w.TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [mk()] }));
      await sleep(after);
    }
    // A tap on a menu's copy at framebuffer px (x, y) of its first box, if the copy is on top there.
    async function tapCopy(t, g, kind, x, y, after) {
      const e = copy(g, kind), r = e.getBoundingClientRect(), b = menu(g, kind).r[0];
      const px = r.left + (x + 0.5) * r.width / b[2], py = r.top + (y + 0.5) * r.height / b[3];
      if (t.ok(g.doc.elementFromPoint(px, py) === e, 'the copy of "' + kind + '" is on top where a finger lands')) await finger(g, px, py, 80, after || 700);
    }
    // A menu is up: its copy is as big as the controls, inside the window, and shows what the engine drew.
    async function checkCopy(t, g, kind, size) {
      await waitFor(() => menu(g, kind) && shown(copy(g, kind)), 10000, 'the menu "' + kind + '" and its copy');
      await sleep(500);
      // The last frame, from the page's own hook: g.frame() moves the mouse for a new one, and that closes the shot's menu.
      const f = g.win.engineFrame.last(), b = menu(g, kind).r[0], e = copy(g, kind), r = e.getBoundingClientRect();
      t.ok(near(r.width, b[2] * size) && near(r.height, b[3] * size), kind + ': ' + b[2] + 'x' + b[3] + ' shown as ' + Math.round(r.width) + 'x' + Math.round(r.height));
      t.ok(r.left >= -0.5 && r.top >= -0.5 && r.right <= opts.w + 0.5 && r.bottom <= opts.h + 0.5, 'inside the window');
      const img = e.getContext('2d').getImageData(0, 0, b[2], b[3]).data;
      let same = 0;
      for (let y = 0; y < b[3]; y++) for (let x = 0; x < b[2]; x++) {
        const i = (y * b[2] + x) * 4, j = ((b[1] + y) * f.w + b[0] + x) * 4;
        if (Math.abs(img[i] - f.px[j + 2]) + Math.abs(img[i + 1] - f.px[j + 1]) + Math.abs(img[i + 2] - f.px[j]) < 30) same++;   // BGRA
      }
      t.ok(same / (b[2] * b[3]) > 0.95, 'the same picture as the engine\'s (' + (100 * same / (b[2] * b[3])).toFixed(0) + ' %)');
      return r;
    }
    const files = {};
    async function quickLoad(t, g, save) {
      g.FS.writeFile(SAVES + '/QuickSave.sav', files[save.file]);
      const before = state(g);
      t.eq(g.win.Module._ja2_quick_load(), 1, 'quick load of ' + save.file);
      await waitFor(() => state(g) !== before && state(g) && state(g).screen === SCREEN.GAME && state(g).sector === save.sector && state(g).mercs.some((m) => m.name === 'Cliff' && m.sel), 60000, save.file);
      await sleep(2500);
    }
    async function lookAt(g, name) {
      g.win.Module._ja2_world_report();
      g.win.Module._ja2_look_at(JSON.parse(g.win.__ja2World).people.find((p) => p.name === name).id, 0);
      let last = '', since = 0;
      await sleep(800);
      await waitFor(() => {
        const now = JSON.stringify([state(g).look, state(g).mercs.map((m) => m.pos)]);
        if (now !== last) { last = now; since = Date.now(); }
        return Date.now() - since > 500;
      }, 10000, 'the view to rest');
      return state(g).look;
    }
    const sizes = (g) => ({ map: g.win.__ja2View.scale, panel: $side(g).width, key: g.win.__ja2Pixels.key, fb: g.canvas.width });
    const $side = (g) => g.doc.getElementById('ja2-side').getBoundingClientRect();

    test('a new player: the map at 1.25x, the panel and the buttons at 1.5x', async (t) => {
      const g = t.game;
      await g.waitScreen(SCREEN.MAINMENU, 60000);
      for (const s of [TRUCK_SAVE, BELOW_SAVE, COUNTER_SAVE]) files[s.file] = g.FS.readFile(SAVES + '/' + s.file);
      t.eq([g.win.localStorage.getItem('ja2_scale'), g.win.localStorage.getItem('ja2_controls')], [null, null], 'nothing chosen');
      await loadTestSave(t, g, 'tap', TRUCK_SAVE);
      const s = sizes(g);
      t.ok(near(s.map, MAP, 0.01), 'the map at ' + s.map.toFixed(3) + ' CSS px per pixel (' + s.fb + ' across)');
      if (opts.w > 1000) t.ok(near(s.panel, 640 * SIZE), 'the panel ' + Math.round(s.panel) + ' px wide');
      t.ok(near(s.key, 27 * Math.floor(SIZE * opts.dpr) / opts.dpr, 0.1), 'the buttons ' + s.key + ' px');
      checkOverlaps(t, g, 'the default sizes');
    }, { timeout: 150000 });

    test('another size of the controls holds at once, the map stays', async (t) => {
      const g = t.game, w = g.win, was = sizes(g), set = (f) => { w.controlsSize.set(f); w.layoutCanvas(); return sizes(g); };
      try {
        const one = set(1);
        t.eq([one.map, one.fb], [was.map, was.fb], 'the map is as it was');
        t.eq(one.key, 27, 'smaller buttons');
        if (opts.w > 1000) t.ok(near(one.panel, 640), 'a smaller panel');
        checkOverlaps(t, g, 'the controls at 1x');
        const two = set(2);
        t.eq([two.map, two.fb], [was.map, was.fb], 'the map is as it was');
        if (opts.w > 1000) t.ok(near(two.panel, opts.w), 'the panel at most as wide as the window');
        else t.eq(two.key, was.key, 'beside the side panel not above 1.5x');
        checkOverlaps(t, g, 'the controls at 2x');
      } finally { set(SIZE); w.localStorage.removeItem('ja2_controls'); }
      t.eq(sizes(g), was, 'and back');
    });

    test('the movement menu: enlarged, a tap on its icon does what the icon says', async (t) => {
      const g = t.game, m = state(g).mercs.find((q) => q.sel), look = await lookAt(g, m.name);
      const p = g.toClient(look.x, look.y - 12);
      await finger(g, p.x, p.y, 450, 300);
      await checkCopy(t, g, 'action', SIZE);
      t.eq(state(g).uiMode, UI.MENU, 'the menu\'s mode');
      const b = menu(g, 'action').r[0];
      await tapCopy(t, g, 'action', b[2] >> 1, b[3] >> 1, 800);          // the middle one closes it
      t.eq([state(g).uiMode, state(g).menus.length, copies(g).length], [UI.MOVE, 0, 0], 'the middle icon: closed, no copy left');
    }, { timeout: 40000 });

    test('zoomed in: the menu is at least as big as the map', async (t) => {
      const g = t.game, z = g.win.__ja2Zoom, m = state(g).mercs.find((q) => q.sel);
      const c = g.toClient(m.pos.x, m.pos.y);
      z.by(2, c.x, c.y); await sleep(600);
      try {
        const p = g.toClient(m.pos.x, m.pos.y - 12);
        await finger(g, p.x, p.y, 450, 300);
        const k = g.canvas.getBoundingClientRect().width / g.canvas.width;
        t.ok(k > SIZE, 'the map at ' + k.toFixed(2) + 'x now');
        await checkCopy(t, g, 'action', k);
        await g.press('Escape', 'Escape', 27);
        await waitFor(() => !state(g).menus.length, 5000, 'Escape to close it');
      } finally { z.reset(); await sleep(400); }
    }, { timeout: 40000 });

    test('a message box: enlarged, its button works', async (t) => {
      const g = t.game;
      await g.press('a', 'KeyA', 65);                                      // auto bandage: nobody needs it
      await checkCopy(t, g, 'box', SIZE);
      const b = menu(g, 'box').r[0];
      await tapCopy(t, g, 'box', b[2] >> 1, b[3] - 18, 1200);
      t.ok(!menu(g, 'box') && state(g).screen === SCREEN.GAME, 'OK: the box is gone');
    }, { timeout: 40000 });

    test('the shot\'s buttons stand beside the target, not over it', async (t) => {
      const g = t.game;
      await quickLoad(t, g, BELOW_SAVE);
      const at = await lookAt(g, 'Cliff');
      const pos = () => state(g).mercs.find((m) => m.name === 'Cliff').pos;
      // The enemy is known by his place in the view with the roofs on: the lower one of Cliff's two places.
      let c = pos();
      await g.press('Tab', 'Tab', 9); await sleep(800);
      if (pos().y < c.y) { await g.press('Tab', 'Tab', 9); await sleep(800); }
      c = pos();
      const p = g.toClient(c.x + ENEMY_BELOW[0], c.y + ENEMY_BELOW[1]);
      await finger(g, p.x, p.y, 80, 1200);
      if (!t.ok(at && menu(g, 'touch'), 'the shot\'s menu is up')) return;
      const r = await checkCopy(t, g, 'touch', SIZE), q = menu(g, 'touch').at, x = g.toClient(q[0], q[1]).x;
      t.ok(r.left - x > 20 || x - r.right > 20, 'clear of the target (' + Math.round(x) + '; ' + Math.round(r.left) + ' to ' + Math.round(r.right) + ')');
      const ap = state(g).mercs.find((m) => m.name === 'Cliff').ap, b = menu(g, 'touch').r[0];
      await tapCopy(t, g, 'touch', b[2] >> 1, b[3] - 24, 4000);
      t.ok(state(g).mercs.find((m) => m.name === 'Cliff').ap < ap, 'Do: he shoots');
    }, { timeout: 90000 });

    test('at the counter: the conversation and the shop, with taps on the enlarged ones', async (t) => {
      const g = t.game;
      await quickLoad(t, g, COUNTER_SAVE);
      const h = await lookAt(g, 'Herve'), p = g.toClient(h.x, h.y - 25);
      await finger(g, p.x, p.y, 80, 110);
      await finger(g, p.x, p.y, 80, 300);
      await waitFor(() => state(g).talking === 'panel', 10000, 'the talk panel');
      await sleep(1500);
      await checkCopy(t, g, 'talk', SIZE);
      // "Kaufen", the fifth button. The first tap may only cut the greeting short.
      for (let i = 0; i < 6 && state(g).screen !== SHOP.SCREEN; i++) if (menu(g, 'talk')) await tapCopy(t, g, 'talk', 149, 85, 2500);
      if (!t.eq(state(g).screen, SHOP.SCREEN, 'the shop is open')) return;
      await sleep(1500);
      const e = copy(g, 'shop').getBoundingClientRect(), s = $side(g), v = e.width / 536;
      t.ok(near(e.left, 0) && near(e.top, 0) && v > MAP && v <= SIZE + 0.01, 'the trader\'s part in the corner, at ' + v.toFixed(2) + 'x');
      t.ok(s.top >= e.bottom - 0.5 || s.left >= e.right - 0.5, 'clear of the panel');
      const seen = (f) => { const r = [14, 262, 64, 14]; return frameStats(f, r).mean; };    // "Kontostand"
      const paid = seen(await g.frame());
      for (let i = 0; i < 4 && state(g).screen === SHOP.SCREEN && Math.abs(seen(await g.frame()) - paid) < 0.01; i++) {
        await tapCopy(t, g, 'shop', ...SHOP.ITEM, 1200);
        await tapCopy(t, g, 'shop', ...SHOP.DEAL, 1200);
        await g.press('Enter', 'Enter', 13);                               // "Pay from your account?" Yes
        await sleep(2000);
      }
      t.ok(Math.abs(seen(await g.frame()) - paid) >= 0.01, 'an item and Transaction: paid from the account');
      for (let i = 0; i < 6 && state(g).screen === SHOP.SCREEN; i++) await tapCopy(t, g, 'shop', ...SHOP.DONE, 2500);
      t.eq([state(g).screen, copies(g).length], [SCREEN.GAME, 0], 'Done: back on the battlefield, no copy left');
    }, { timeout: 120000 });

    test('no serious errors in the session', async (t) => { t.eq(seriousErrors(t.game), [], 'no serious errors'); });
  });
});

// Placing the mercs before a battle (Tactical_Placement_GUI.cc). The engine draws it like a menu, 640x480 in the middle
// of the frame, and reports a screen of its own (GetWebScreen, WebState.cc): it fills the window, without anything of
// ours (decisions/2026-12-31-placing-screen-without-our-controls.md). From the mine to the missiles in D15, where there
// are always enemies, with the game's own test keys.
[['tablet 1194x834', { w: 1194, h: 834, touch: true, dpr: 2, sizes: 'default' }], ['phone 734x393', { w: 734, h: 393, touch: true, dpr: 3, sizes: 'default' }]].forEach(([device, opts]) => {
  session(device + ', touch, placing the mercs', opts, (test) => {
    const state = (g) => g.win.__ja2GameState;
    const DONE = [46, 452], WEST = [[16, 90], [16, 135], [16, 180], [16, 225]];   // in the 640x480; the squad comes from the west
    async function ctrl(g, keys) {
      g.key('keydown', 'Control', 'ControlLeft', 17); await sleep(80);
      for (const c of keys) { await g.press(c, 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)); await sleep(60); }
      g.key('keyup', 'Control', 'ControlLeft', 17); await sleep(200);
    }

    test('it fills the window, and nothing of ours is on it', async (t) => {
      const g = t.game;
      await g.waitScreen(SCREEN.MAINMENU, 60000);
      await loadTestSave(t, g, 'tap', MINE_SAVE);
      await ctrl(g, 'iguana');                                              // the test keys on (German edition)
      await g.press('m', 'KeyM', 77);
      await g.waitScreen(SCREEN.MAP, 20000);
      await g.tap(...g.std(201, 150)); await sleep(500);                    // the first merc's destination: chosen to move
      const [x, y] = g.std(270 + 21 * 15 + 10, 10 + 18 * 4 + 9);            // D15
      await g.move(x - 5, y - 3); await g.move(x, y); await sleep(300);
      await ctrl(g, 't');                                                   // the whole squad there, at once
      await sleep(1500);
      for (let i = 0; i < 6 && g.screen() === SCREEN.MAP; i++) { await g.tap(...g.std(125, 70)); await sleep(1500); }   // "Go to sector"
      await g.waitScreen(SCREEN.PLACING, 30000);
      t.eq([state(g).screen, state(g).sector, state(g).mercs.length], [SCREEN.PLACING, 'D15', 0], 'D15, nobody placed yet');
      const r = g.canvas.getBoundingClientRect(), k = r.width / g.canvas.width, p = g.toClient(...g.std(0, 0));
      t.ok(Math.abs(k - Math.min(opts.w / 640, opts.h / 480)) < 0.01, 'the 640x480 as large as they fit: ' + k.toFixed(2) + 'x');
      t.ok(Math.abs(p.x - (opts.w - 640 * k) / 2) < 2 && Math.abs(p.y - (opts.h - 480 * k) / 2) < 2, 'and in the middle');
      t.eq(overlaps(g).n, 0, 'none of our controls, no panel');
      const covered = [['Clear', 46, 347], ['Spread', 46, 382], ['Group', 46, 417], ['Done', ...DONE], ['a portrait', 110, 385], ['the map\'s corner', 630, 310]]
        .filter(([, fx, fy]) => { const q = g.toClient(...g.std(fx, fy)); return g.doc.elementFromPoint(q.x, q.y) !== g.canvas; });
      t.eq(covered, [], 'every button of the game is on top where a finger lands');
      t.eq([state(g).canSave, state(g).canLoad], [false, false], 'no quick save or load there');
    }, { timeout: 150000 });

    test('a wrong place: the message leaves everything as it is', async (t) => {
      const g = t.game, r = g.canvas.getBoundingClientRect().width;
      await g.tap(...g.std(300, 150));
      await waitFor(() => state(g).screen === SCREEN.MSG_BOX, 5000, 'the message');
      t.eq([g.screen(), overlaps(g).n, g.canvas.getBoundingClientRect().width], [SCREEN.PLACING, 0, r], 'the same size, none of our controls');
      await sleep(500);
      await g.tap(...g.std(320, 184));                                      // OK
      await waitFor(() => state(g).screen === SCREEN.PLACING, 5000, 'the message to go');
    });

    test('everybody placed with taps, Done: the battlefield with our controls', async (t) => {
      const g = t.game;
      await g.tap(...g.std(...DONE)); await sleep(500);
      t.eq(g.screen(), SCREEN.PLACING, 'Done does nothing while somebody is missing');
      for (const at of WEST) { await g.tap(...g.std(...at)); await sleep(500); }
      await g.tap(...g.std(...DONE));
      await g.waitScreen(SCREEN.GAME, 15000);
      await waitFor(() => state(g).mercs.length, 5000, 'the mercs');
      t.eq([state(g).screen, state(g).sector, state(g).mercs.length], [SCREEN.GAME, 'D15', 4], 'all four are there');
      await sleep(1000);
      checkOverlaps(t, g, 'after it');
      t.ok(shown(g.doc.getElementById('ja2-side')) && shown(g.doc.getElementById('ja2-tools')), 'the panel and the buttons are back');
    }, { timeout: 60000 });

    test('no serious errors in the session', async (t) => { t.eq(seriousErrors(t.game), [], 'no serious errors'); });
  });
});
